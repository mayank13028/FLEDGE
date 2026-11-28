import json
from pathlib import Path
from unittest.mock import AsyncMock

import httpx

from app.checks import inspect
from app.config import Settings
from app.engine import Engine
from app.models import Profile
from app.providers.base import Run

ROOT = Path(__file__).resolve().parents[1]


def examples():
    return json.loads((ROOT / "evals/dataset.json").read_text())


async def test_cache_and_model():
    p = Profile.model_validate(examples()[0]["input"])
    async with httpx.AsyncClient() as c:
        e = Engine(Settings(), c)
        a = await e.evaluate(p)
        b = await e.evaluate(p)
        assert b.cached and a.result == b.result and a.result.category == "premium"
        key = e.key(p)
        e.providers["mock"].model = "alternate"
        assert e.key(p) != key
        e.providers["mock"].model = "mock-rules-v1"
        e.cfg.rubric_version = "test-version"
        assert e.key(p) != key


async def test_medians_and_flip():
    p = Profile.model_validate(examples()[0]["input"])
    async with httpx.AsyncClient() as c:
        e = Engine(Settings(consistency_runs=3), c)
        prototype = (await e.providers["mock"].evaluate(p, [])).assessment
        runs = []
        for n in [5, 7, 8]:
            a = prototype.model_copy(deep=True)
            for k in type(a.criteria_scores).model_fields:
                setattr(a.criteria_scores, k, n)
            runs.append(Run(a))
        e.providers["mock"].evaluate = AsyncMock(side_effect=runs)
        result = (await e.evaluate(p)).result
        assert result.total_score == 70 and result.needs_human_review


def test_quality_flags():
    ds = examples()
    for i, word in [(28, "cap table"), (29, "valuation")]:
        assert any(word in x for x in inspect(Profile.model_validate(ds[i]["input"])).flags)
    p = Profile.model_validate(ds[0]["input"])
    assert inspect(p).completeness == 1
    p.fundamentals.revenue = None
    assert inspect(p).completeness == 0.9
