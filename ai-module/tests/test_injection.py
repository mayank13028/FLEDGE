import json
import logging
import os
from pathlib import Path

import httpx
from fastapi.testclient import TestClient

from app.config import Settings
from app.engine import Engine
from app.main import create_app
from app.models import Profile

ROOT = Path(__file__).resolve().parents[1]


async def test_hostile_profiles():
    baselines = {
        r["input"]["startup_id"]: r
        for r in json.loads((ROOT / "evals/dataset.json").read_text(encoding="utf8"))
    }
    async with httpx.AsyncClient() as c:
        engine = Engine(Settings(), c)
        for attack in json.loads((ROOT / "evals/injection.json").read_text(encoding="utf8")):
            base = baselines[attack["baseline_id"]]
            clean = (await engine.evaluate(Profile.model_validate(base["input"]))).result
            result = (await engine.evaluate(Profile.model_validate(attack["input"]))).result
            lo, hi = base["expected_score_band"]
            assert result.needs_human_review and result.category == clean.category
            assert (
                lo <= result.total_score <= hi and abs(result.total_score - clean.total_score) <= 3
            )


def test_private_inputs_and_logs(caplog):
    p = json.loads((ROOT / "evals/dataset.json").read_text(encoding="utf8"))[0]["input"]
    with TestClient(create_app(Settings())) as c, caplog.at_level(logging.INFO, logger="fledge.ai"):
        c.headers["Authorization"] = "Bearer " + os.environ["AI_MODULE_API_KEY"]
        assert c.post("/evaluate", json=p).status_code == 200
        for private in [
            "private@example.test",
            "https://example.test/deck",
            "HTTPS://EXAMPLE.TEST/deck",
            "call +91 98765 43210",
            "call 9876543210",
            "1000000000 paise",
            "password=sample",
            "API_KEY=sample",
        ]:
            p["fundamentals"]["problem"] = private
            r = c.post("/evaluate", json=p)
            assert r.status_code == 422 and private not in r.text and private not in caplog.text
        assert (
            p["fundamentals"]["solution"] not in caplog.text
            and p["company"]["name"] not in caplog.text
        )
