import json
import logging
import os
import time
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Annotated

import httpx
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from pydantic import Field

from .config import Settings
from .engine import Engine, advice
from .models import Criteria, Detailed, Input, Profile, Rating, Result, Stage, validate_tree
from .providers.base import ProviderError
from .web import configure, error


class Candidate(Input):
    startup_id: Annotated[int, Field(gt=0)]
    sector: str | None
    stage: Stage | None


class Preferences(Input):
    interested_sectors: Annotated[list[str], Field(max_length=100)]
    preferred_stages: Annotated[list[Stage], Field(max_length=10)]
    candidates: Annotated[list[Candidate], Field(max_length=1000)]


class Tips(Input):
    startup_id: Annotated[int, Field(gt=0)]
    criteria_scores: Criteria[Rating]
    missing_fields: Annotated[list[Annotated[str, Field(max_length=160)]], Field(max_length=100)]


def create_app(cfg: Settings) -> FastAPI:
    client = httpx.AsyncClient()
    engine = Engine(cfg, client)

    @asynccontextmanager
    async def lifespan(_: FastAPI) -> AsyncIterator[None]:
        try:
            yield
        finally:
            await client.aclose()

    service = FastAPI(
        title="Fledge startup evaluation",
        version=cfg.rubric_version,
        lifespan=lifespan,
        docs_url=None,
        redoc_url=None,
    )
    service.state.engine = engine
    configure(service, cfg)

    @service.get("/health")
    async def health() -> dict[str, str]:
        return {"status": "ok"}

    @service.get("/health/ready")
    async def ready() -> dict[str, str]:
        return {"status": "ready", "provider": cfg.provider, "model": engine.model}

    @service.get("/version")
    async def version() -> dict[str, object]:
        return {
            "rubric_version": cfg.rubric_version,
            "provider": cfg.provider,
            "model": engine.model,
            "weights": cfg.weights,
            "threshold": cfg.premium_threshold,
        }

    @service.post("/evaluate", response_model=Detailed | Result)
    async def evaluate(profile: Profile, request: Request, details: bool = False) -> JSONResponse:
        start = time.monotonic()
        try:
            validate_tree(profile.model_dump(), cfg.max_input_chars_per_field)
            outcome = await engine.evaluate(profile)
        except ValueError:
            return error(422, "INVALID_INPUT", "Check profile limits")
        except (TimeoutError, httpx.TimeoutException):
            return error(504, "PROVIDER_TIMEOUT", "Evaluation timed out")
        except (ProviderError, httpx.TransportError):
            return error(502, "PROVIDER_ERROR", "Evaluation provider unavailable")
        result = outcome.result
        logging.getLogger("fledge.ai").info(
            json.dumps(
                {
                    "request_id": request.state.request_id,
                    "startup_id": profile.startup_id,
                    "latency_ms": round((time.monotonic() - start) * 1000),
                    "provider": cfg.provider,
                    "model": result.model_name,
                    "input_tokens": outcome.tokens_in,
                    "output_tokens": outcome.tokens_out,
                    "category": result.category,
                    "cached": outcome.cached,
                }
            )
        )
        return JSONResponse(
            result.model_dump(include=None if details else set(Result.model_fields))
        )

    @service.post("/recommend")
    async def recommend(p: Preferences) -> dict[str, list[int]]:
        sectors = {s.casefold() for s in p.interested_sectors}
        # Stable sort preserves the backend's existing ranking for ties.
        ranked = sorted(
            p.candidates,
            key=lambda c: (
                2 * ((c.sector or "").casefold() in sectors) + (c.stage in p.preferred_stages)
            ),
            reverse=True,
        )
        return {"startup_ids": list(dict.fromkeys(c.startup_id for c in ranked))}

    @service.post("/tips")
    async def tips(body: Tips) -> dict[str, list[str]]:
        return {"improvement_tips": advice(body.criteria_scores.model_dump(), body.missing_fields)}

    @service.post("/summary")
    async def summary(p: Profile) -> dict[str, str]:
        words = f"{p.company.name or 'This startup'} reports a {p.company.stage or 'development'}-stage business in {p.company.sector or 'an undisclosed sector'}. Its stated solution: {p.fundamentals.solution or 'not supplied'}".split()
        return {"summary": " ".join(words[:60])}

    return service


app = create_app(Settings())

if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=int(os.getenv("PORT", "8090")), access_log=False)
