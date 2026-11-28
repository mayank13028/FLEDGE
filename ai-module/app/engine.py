import asyncio
import hashlib
import json
import time
from dataclasses import dataclass
from datetime import date
from statistics import median
from weakref import WeakValueDictionary

import httpx
from cachetools import TTLCache

from .checks import inspect
from .config import Settings
from .models import Assessment, Criteria, Detailed, Profile
from .providers import anthropic, mock, openai
from .providers.base import LLMProvider, ProviderError, Run
from .rubric import CRITERIA, DISCLAIMER, display_score, score

GUIDANCE = {
    "traction": "Supply dated revenue, retention and active-customer figures for the same period.",
    "team": "Document ownership of product delivery, sales and operations by role.",
    "market": "Quantify the initial buyer segment and compare two purchasing alternatives.",
    "funding_history": "Reconcile share percentages and disclose prior rounds or bootstrapping.",
    "future_planning": "Attach dates, budgets and acceptance measures to both roadmap horizons.",
    "product": "Describe a customer trial and its measured outcome against the current alternative.",
    "ask_realism": "Link the funding amount and proposed equity to runway and delivery milestones.",
}


def advice(scores: dict[str, float], missing: list[str]) -> list[str]:
    tips = ["Complete " + k + " with a dated figure or specific evidence." for k in missing[:3]]
    return (tips + [GUIDANCE[k] for k in sorted(CRITERIA, key=scores.__getitem__)[:3]])[:6]


@dataclass
class Outcome:
    result: Detailed
    tokens_in: int = 0
    tokens_out: int = 0
    cached: bool = False


class Engine:
    def __init__(self, cfg: Settings, client: httpx.AsyncClient):
        self.cfg = cfg
        self.providers: dict[str, LLMProvider] = {
            "mock": mock.Provider(),
            "openai": openai.Provider(cfg, client),
            "anthropic": anthropic.Provider(cfg, client),
        }
        self.cache: TTLCache[str, Detailed] = TTLCache(maxsize=512, ttl=cfg.cache_ttl_s)
        self.locks: WeakValueDictionary[str, asyncio.Lock] = WeakValueDictionary()

    @property
    def model(self) -> str:
        return self.providers[self.cfg.provider].model

    def key(self, p: Profile) -> str:
        parts = [
            p.model_dump(),
            self.cfg.rubric_version,
            self.cfg.provider,
            self.model,
            self.cfg.weights,
            self.cfg.premium_threshold,
            self.cfg.consistency_runs,
            self.cfg.consistency_max_spread,
            self.cfg.min_data_completeness,
            date.today().isoformat(),
        ]
        return hashlib.sha256(
            json.dumps(parts, sort_keys=True, separators=(",", ":")).encode()
        ).hexdigest()

    async def sample(
        self, provider: LLMProvider, p: Profile, flags: list[str], budget: float
    ) -> list[Run]:
        tasks = [
            asyncio.create_task(provider.evaluate(p, flags))
            for _ in range(self.cfg.consistency_runs)
        ]
        try:
            async with asyncio.timeout(budget):
                return await asyncio.gather(*tasks)
        finally:
            for t in tasks:
                if not t.done():
                    t.cancel()
            await asyncio.gather(*tasks, return_exceptions=True)

    async def evaluate(self, p: Profile) -> Outcome:
        key = self.key(p)
        async with asyncio.timeout(self.cfg.request_timeout_s):
            if not self.cfg.cache_enabled:
                return await self._evaluate(p, key)
            async with self.locks.setdefault(key, asyncio.Lock()):
                if key in self.cache:
                    return Outcome(self.cache[key], cached=True)
                return await self._evaluate(p, key)

    async def _evaluate(self, p: Profile, key: str) -> Outcome:
        cfg = self.cfg
        checks = inspect(p)
        flags = list(checks.flags)
        valid = not checks.missing and checks.completeness >= cfg.min_data_completeness
        model = self.model
        calls_in = calls_out = 0
        fallback = False
        if valid:
            deadline = time.monotonic() + cfg.request_timeout_s - 0.05
            has_backup = bool(cfg.fallback_provider and cfg.fallback_provider != cfg.provider)
            try:
                runs = await self.sample(
                    self.providers[cfg.provider],
                    p,
                    flags,
                    (deadline - time.monotonic()) * (0.8 if has_backup else 1),
                )
            except (ProviderError, httpx.TransportError, TimeoutError):
                if not has_backup:
                    raise
                fallback = True
                provider = self.providers[cfg.fallback_provider]
                model = provider.model
                flags.append("Primary provider unavailable; fallback evaluation used.")
                runs = await self.sample(provider, p, flags, deadline - time.monotonic())
            calls_in = sum(r.input_tokens for r in runs)
            calls_out = sum(r.output_tokens for r in runs)
            scores = {
                k: median([getattr(run.assessment.criteria_scores, k) for run in runs])
                for k in CRITERIA
            }
            totals = [
                score(
                    run.assessment.criteria_scores.model_dump(), cfg.weights, cfg.premium_threshold
                )
                for run in runs
            ]
            if (
                max(v for v, _ in totals) - min(v for v, _ in totals) > cfg.consistency_max_spread
                or len({c for _, c in totals}) > 1
            ):
                flags.append("Independent evaluations disagreed; human review requested.")
            selected = min(
                runs,
                key=lambda r: sum(
                    abs(getattr(r.assessment.criteria_scores, k) - scores[k]) for k in CRITERIA
                ),
            )
            assessment = selected.assessment
        else:
            model = "data-check-v1"
            scores = dict.fromkeys(CRITERIA, 0.0)
            assessment = Assessment(
                criteria_scores=Criteria[float](**scores),
                criteria_reasons=Criteria[str](
                    **dict.fromkeys(CRITERIA, "Assessment deferred pending required evidence.")
                ),
                summary="Incomplete profile. Submit the missing evidence before evaluation.",
                strengths=[],
                risks=[],
            )
        total, category = score(scores, cfg.weights, cfg.premium_threshold)
        result = Detailed(
            display_score=display_score(total),
            startup_id=p.startup_id,
            criteria_scores=Criteria[float](**scores),
            criteria_reasons=assessment.criteria_reasons,
            total_score=total,
            category=category,
            summary=assessment.summary + " " + DISCLAIMER,
            strengths=assessment.strengths,
            risks=assessment.risks + flags,
            missing_fields=checks.missing,
            data_completeness=checks.completeness,
            model_name=model,
            rubric_version=cfg.rubric_version,
            review_reasons=flags,
            needs_human_review=bool(flags),
            disclaimer=DISCLAIMER,
            improvement_tips=advice(scores, checks.missing),
        )
        if cfg.cache_enabled and not fallback:
            self.cache[key] = result
        return Outcome(result, calls_in, calls_out)
