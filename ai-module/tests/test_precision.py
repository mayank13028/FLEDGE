import asyncio

import httpx
from test_engine import examples

from app.config import Settings
from app.engine import Engine
from app.models import Profile
from app.rubric import DEFAULT_WEIGHTS, display_score, score


def test_display_rounding_cannot_unlock_premium():
    total, label = score(dict.fromkeys(DEFAULT_WEIGHTS, 6.996), DEFAULT_WEIGHTS, 70)
    assert total == 69.96 and label == "normal" and display_score(total) == 70.0


async def test_concurrent_duplicates_share_computation():
    async with httpx.AsyncClient() as c:
        engine = Engine(Settings(), c)
        p = Profile.model_validate(examples()[0]["input"])
        results = await asyncio.gather(*(engine.evaluate(p) for _ in range(8)))
        assert sum(r.cached for r in results) == 7 and all(
            r.result == results[0].result for r in results
        )
