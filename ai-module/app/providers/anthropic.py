from typing import Any

import httpx

from ..config import Settings
from ..models import Assessment
from .remote import Remote


class Provider(Remote):
    def __init__(self, cfg: Settings, client: httpx.AsyncClient):
        super().__init__(cfg, client, cfg.anthropic_model)

    def request(self, user: str, repair: bool) -> tuple[str, dict[str, str], dict[str, Any]]:
        body = {
            "model": self.model,
            "temperature": self.cfg.temperature,
            "max_tokens": self.cfg.max_output_tokens,
            "system": self.system
            + (" Correct the tool arguments to match the schema." if repair else ""),
            "messages": [{"role": "user", "content": user}],
            "tools": [
                {
                    "name": "assess",
                    "description": "Record evidence-based criterion scores",
                    "input_schema": Assessment.model_json_schema(),
                }
            ],
            "tool_choice": {"type": "tool", "name": "assess"},
        }
        return (
            "https://api.anthropic.com/v1/messages",
            {
                "x-api-key": self.cfg.anthropic_api_key.get_secret_value(),
                "anthropic-version": "2023-06-01",
            },
            body,
        )

    def parse(self, data: dict[str, Any]) -> tuple[object, int, int]:
        tool = next(
            c for c in data["content"] if c.get("type") == "tool_use" and c.get("name") == "assess"
        )
        usage = data.get("usage", {})
        return tool["input"], usage.get("input_tokens", 0), usage.get("output_tokens", 0)
