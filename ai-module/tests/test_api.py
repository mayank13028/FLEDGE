import os

from fastapi.testclient import TestClient

from app.config import Settings
from app.main import create_app
from app.models import Result


def test_auth_limits_and_short_circuit(monkeypatch):
    app = create_app(Settings(rate_limit_per_min=3))

    def forbidden(*args):
        raise AssertionError("provider should not run")

    monkeypatch.setattr(app.state.engine.providers["mock"], "evaluate", forbidden)
    with TestClient(app) as client:
        assert client.get("/health").status_code == 200
        assert client.get("/version").status_code == 401
        assert client.get("/version", headers={"Authorization": "Bearer wrong"}).status_code == 401
        client.headers.update({"Authorization": "Bearer " + os.environ["AI_MODULE_API_KEY"]})
        r = client.post("/evaluate", json={"startup_id": 1})
        assert set(r.json()) == set(Result.model_fields)
        assert r.json()["missing_fields"] and r.json()["model_name"] == "data-check-v1"
        assert (
            client.post("/evaluate", json={"startup_id": 1, "password": "secret"}).status_code
            == 422
        )
        assert client.post("/evaluate", content=b"x" * 200001).status_code == 413
        assert client.get("/version").status_code == 429
