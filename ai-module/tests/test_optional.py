import os

from fastapi.testclient import TestClient
from test_engine import examples

from app.config import Settings
from app.main import create_app
from app.rubric import DEFAULT_WEIGHTS


def test_optional_contracts():
    with TestClient(create_app(Settings())) as client:
        client.headers["Authorization"] = "Bearer " + os.environ["AI_MODULE_API_KEY"]
        out = client.post(
            "/recommend",
            json={
                "interested_sectors": ["AgriTech"],
                "preferred_stages": ["mvp"],
                "candidates": [
                    {"startup_id": 1, "sector": None, "stage": "mvp"},
                    {"startup_id": 2, "sector": "agritech", "stage": None},
                    {"startup_id": 3, "sector": "agritech", "stage": "mvp"},
                ],
            },
        )
        assert out.json() == {"startup_ids": [3, 2, 1]}
        tips = client.post(
            "/tips",
            json={
                "startup_id": 1,
                "criteria_scores": dict.fromkeys(DEFAULT_WEIGHTS, 5),
                "missing_fields": ["funding.shareholding"],
            },
        ).json()
        assert list(tips) == ["improvement_tips"] and 3 <= len(tips["improvement_tips"]) <= 6
        p = examples()[0]["input"]
        summary = client.post("/summary", json=p).json()
        assert 0 < len(summary["summary"].split()) <= 60
        details = client.post("/evaluate?details=true", json=p).json()
        assert details["disclaimer"] in details["summary"] and "needs_human_review" in details
