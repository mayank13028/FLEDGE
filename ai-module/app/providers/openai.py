import json
from typing import Any

import httpx

from ..config import Settings
from ..models import Assessment
from .remote import Remote


class Provider(Remote):
    def __init__(self, cfg: Settings, client: httpx.AsyncClient):
        super().__init__(cfg, client, cfg.openai_model)

    def request(self, user: str, repair: bool) -> tuple[str, dict[str, str], dict[str, Any]]:
        system = self.system + (
            " Return a corrected response matching every field of the schema." if repair else ""
        )
        body = {
            "model": self.model,
            "temperature": self.cfg.temperature,
            "max_completion_tokens": self.cfg.max_output_tokens,
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": user}],
            "response_format": {
                "type": "json_schema",
                "json_schema": {
                    "name": "startup_assessment",
                    "strict": True,
                    "schema": Assessment.model_json_schema(),
                },
            },
        }
        return (
            (self.cfg.openai_base_url or "https://api.openai.com/v1").rstrip("/")
            + "/chat/completions",
            {"Authorization": "Bearer " + self.cfg.openai_api_key.get_secret_value()},
            body,
        )

    def parse(self, data: dict[str, Any]) -> tuple[object, int, int]:
        usage = data.get("usage", {})
        return (
            json.loads(data["choices"][0]["message"]["content"]),
            usage.get("prompt_tokens", 0),
            usage.get("completion_tokens", 0),
        )
