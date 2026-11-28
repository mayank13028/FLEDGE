import secrets

import pytest
from pydantic import ValidationError

from app.config import Settings


def test_settings(monkeypatch):
    monkeypatch.setenv("AI_MODULE_API_KEY", secrets.token_urlsafe(32))
    assert sum(Settings().weights.values()) == 100
    monkeypatch.setenv("WEIGHT_TEAM", "2")
    with pytest.raises(ValidationError):
        Settings()
