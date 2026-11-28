import json
import secrets

import httpx
import pytest
import respx
from test_engine import examples

from app.config import Settings
from app.engine import Engine
from app.models import Profile
from app.providers.base import ProviderError
from app.providers.mock import Provider


@pytest.mark.parametrize("name", ["openai", "anthropic"])
@respx.mock
async def test_remote_native_schema_repair_then_success(name):
    cfg = Settings(
        provider=name,
        openai_model="selected-model",
        anthropic_model="selected-model",
        openai_api_key=secrets.token_hex(16),
        anthropic_api_key=secrets.token_hex(16),
        fallback_provider="",
    )
    p = Profile.model_validate(examples()[0]["input"])
    good = (await Provider().evaluate(p, [])).assessment.model_dump()
    url = (
        "https://api.openai.com/v1/chat/completions"
        if name == "openai"
        else "https://api.anthropic.com/v1/messages"
    )

    def wrap(data):
        if name == "openai":
            return {
                "choices": [{"message": {"content": json.dumps(data)}}],
                "usage": {"prompt_tokens": 12, "completion_tokens": 7},
            }
        return {
            "content": [{"type": "tool_use", "name": "assess", "input": data}],
            "usage": {"input_tokens": 12, "output_tokens": 7},
        }

    # A provider-supplied label or total is invalid; only service code assigns them.
    route = respx.post(url).mock(
        side_effect=[
            httpx.Response(429),
            httpx.Response(200, json=wrap({**good, "category": "normal", "total_score": 0})),
            httpx.Response(200, json=wrap(good)),
        ]
    )
    async with httpx.AsyncClient() as c:
        out = await Engine(cfg, c).evaluate(p)
    assert (
        route.call_count == 3
        and out.result.category == "premium"
        and out.result.model_name == "selected-model"
    )
    request = json.loads(route.calls.last.request.content)
    assert "response_format" in request if name == "openai" else "tool_choice" in request
    assert out.tokens_in >= 12 and out.tokens_out >= 7


@respx.mock
async def test_timeout_and_fallback():
    p = Profile.model_validate(examples()[0]["input"])
    cfg = Settings(
        provider="openai", openai_model="test", openai_api_key=secrets.token_hex(16), max_retries=0
    )
    route = respx.post("https://api.openai.com/v1/chat/completions").mock(
        side_effect=httpx.ReadTimeout("timeout")
    )
    async with httpx.AsyncClient() as c:
        engine = Engine(cfg, c)
        out = await engine.evaluate(p)
        assert (
            out.result.model_name == "mock-rules-v1"
            and out.result.needs_human_review
            and not engine.cache
        )
        cfg.fallback_provider = ""
        with pytest.raises(httpx.ReadTimeout):
            await engine.evaluate(p)
        route.mock(return_value=httpx.Response(200, json={"choices": []}))
        with pytest.raises(ProviderError):
            await engine.evaluate(p)


@respx.mock
async def test_remote_allows_paise_amounts_but_blocks_phone_leaks():
    raw_input = dict(examples()[0]["input"])
    raw_input["fundamentals"] = {**raw_input["fundamentals"], "revenue": 1000000000000000}
    raw_input["funding"] = {**raw_input["funding"], "ask_amount": 2000000000}
    p = Profile.model_validate(raw_input)
    cfg = Settings(
        provider="openai",
        openai_model="selected-model",
        openai_api_key=secrets.token_hex(16),
        fallback_provider="",
        max_retries=0,
    )
    good = (await Provider().evaluate(p, [])).assessment.model_dump()
    good["summary"] = (
        "Revenue 1000000000000000 (1000000000 paise, alt 1234567890123456 paise) "
        "and echoed ask (2000000000) / 2000000000 (20 Cr)."
    )
    def wrap(data):
        return {
            "choices": [{"message": {"content": json.dumps(data)}}],
            "usage": {"prompt_tokens": 10, "completion_tokens": 5},
        }
    route = respx.post("https://api.openai.com/v1/chat/completions").mock(
        return_value=httpx.Response(200, json=wrap(good))
    )
    async with httpx.AsyncClient() as c:
        out = await Engine(cfg, c).evaluate(p)
        assert route.call_count == 1 and "1000000000 paise" in out.result.summary
        for leaked in [
            "Call 9876543210 now",
            "Call +91 9876543210 paise",
            "Call 9876543210) paise",
            "Call 98765-43210",
            "Reach founder@example.test",
            "See https://evil.example/leak",
        ]:
            bad = {**good, "summary": leaked}
            route.mock(return_value=httpx.Response(200, json=wrap(bad)))
            with pytest.raises(ProviderError):
                await Engine(cfg, c).evaluate(p)
