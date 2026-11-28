import json
from abc import ABC, abstractmethod
from typing import Any

import httpx
from pydantic import ValidationError
from tenacity import AsyncRetrying, retry_if_exception_type, stop_after_attempt, wait_exponential

from ..config import ROOT, Settings
from ..models import Assessment, Profile, validate_output_tree
from ..rubric import ANCHORS, CRITERIA
from .base import ProviderError, Run


class Retryable(ProviderError):
    pass


class Remote(ABC):
    def __init__(self, cfg: Settings, client: httpx.AsyncClient, model: str):
        self.cfg, self.client, self.model = cfg, client, model
        directory = ROOT / "prompts" / cfg.rubric_version
        self.system = (
            (directory / "system.md").read_text(encoding="utf8")
            + "\n"
            + (directory / "evaluate.md").read_text(encoding="utf8")
            + "\n"
            + ANCHORS
            + "\n"
            + "\n".join(f"{k} ({cfg.weights[k]}%): {v[1]}" for k, v in CRITERIA.items())
        )

    @abstractmethod
    def request(self, user: str, repair: bool) -> tuple[str, dict[str, str], dict[str, Any]]: ...
    @abstractmethod
    def parse(self, data: dict[str, Any]) -> tuple[object, int, int]: ...
    async def evaluate(self, profile: Profile, flags: list[str]) -> Run:
        data = profile.model_dump()
        # Personal names are unnecessary for judging capital structure.
        for h in data["funding"]["shareholding"] or []:
            name = h["holder"].casefold()
            h["holder"] = (
                "founding team" if "found" in name or "promoter" in name else "other holder"
            )
        for r in data["funding"]["previous_rounds"] or []:
            r["investors"] = "disclosed" if r["investors"] else ""
        user = (
            "<profile_data>"
            + json.dumps({"profile": data, "validation_flags": flags}, ensure_ascii=True)
            .replace("<", "\\u003c")
            .replace(">", "\\u003e")
            + "</profile_data>"
        )
        raw_amounts = [
            profile.fundamentals.revenue,
            profile.funding.ask_amount,
            *(r.amount for r in profile.funding.previous_rounds or []),
        ]
        allowed_amounts = {str(n) for n in raw_amounts if n is not None}
        used_in = used_out = 0
        for repair in (False, True):
            url, headers, body = self.request(user, repair)
            async for attempt in AsyncRetrying(
                retry=retry_if_exception_type((httpx.TransportError, Retryable)),
                wait=wait_exponential(multiplier=0.1, max=1),
                stop=stop_after_attempt(self.cfg.max_retries + 1),
                reraise=True,
            ):
                with attempt:
                    response = await self.client.post(
                        url, headers=headers, json=body, timeout=self.cfg.request_timeout_s
                    )
                    if response.status_code == 429 or response.status_code >= 500:
                        raise Retryable("Upstream temporarily unavailable")
                    if not response.is_success:
                        raise ProviderError("Upstream request rejected")
            try:
                raw, tin, tout = self.parse(response.json())
                used_in += tin
                used_out += tout
                validate_output_tree(raw, 4000, allowed_amounts)
                assessment = Assessment.model_validate(raw)
                return Run(assessment, used_in, used_out)
            except (ValidationError, ValueError, TypeError, KeyError, IndexError, StopIteration):
                if repair:
                    raise ProviderError("Invalid structured assessment") from None
        raise ProviderError("No assessment")
