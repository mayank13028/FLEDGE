from pathlib import Path
from typing import Literal, Self

from pydantic import Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

from .rubric import CRITERIA, DEFAULT_WEIGHTS, VERSION

ROOT = Path(__file__).resolve().parents[1]


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=ROOT / ".env", extra="ignore", hide_input_in_errors=True
    )
    app_env: Literal["development", "test", "production"] = "development"
    port: int = Field(8090, ge=1, le=65535)
    log_level: Literal["debug", "info", "warning", "error"] = "info"
    ai_module_api_key: SecretStr
    allowed_origins: str = ""
    provider: Literal["mock", "openai", "anthropic"] = "mock"
    fallback_provider: Literal["mock", "openai", "anthropic", ""] = "mock"
    openai_api_key: SecretStr = SecretStr("")
    openai_model: str = ""
    openai_base_url: str = "https://api.openai.com/v1"
    anthropic_api_key: SecretStr = SecretStr("")
    anthropic_model: str = ""
    temperature: float = Field(0, ge=0, le=1)
    max_output_tokens: int = Field(2500, ge=128, le=16000)
    request_timeout_s: float = Field(45, gt=0, le=45)
    max_retries: int = Field(2, ge=0, le=5)
    rubric_version: str = VERSION
    premium_threshold: float = Field(70, ge=0, le=100)
    weight_traction: float = DEFAULT_WEIGHTS["traction"]
    weight_team: float = DEFAULT_WEIGHTS["team"]
    weight_market: float = DEFAULT_WEIGHTS["market"]
    weight_funding_history: float = DEFAULT_WEIGHTS["funding_history"]
    weight_future_planning: float = DEFAULT_WEIGHTS["future_planning"]
    weight_product: float = DEFAULT_WEIGHTS["product"]
    weight_ask_realism: float = DEFAULT_WEIGHTS["ask_realism"]
    min_data_completeness: float = Field(0.6, ge=0.6, le=1)
    consistency_runs: int = Field(1, ge=1, le=9)
    consistency_max_spread: float = Field(8, ge=0, le=100)
    cache_enabled: bool = True
    cache_ttl_s: int = Field(86400, gt=0)
    rate_limit_per_min: int = Field(30, ge=1)
    max_input_chars_per_field: int = Field(4000, ge=1, le=4000)

    @property
    def weights(self) -> dict[str, float]:
        return {k: float(getattr(self, "weight_" + k)) for k in CRITERIA}

    @model_validator(mode="after")
    def validate_setup(self) -> Self:
        secret = self.ai_module_api_key.get_secret_value()
        if len(secret) < 24 or secret.startswith("__"):
            raise ValueError("Set a private AI_MODULE_API_KEY of at least 24 characters")
        if (
            any(not 0 <= w <= 100 for w in self.weights.values())
            or abs(sum(self.weights.values()) - 100) > 1e-8
        ):
            raise ValueError("Rubric weights must sum to 100")
        if self.rubric_version != VERSION:
            raise ValueError("Uninstalled rubric version")
        for name in {self.provider, self.fallback_provider} - {"mock", ""}:
            if (
                not getattr(self, name + "_model")
                or not getattr(self, name + "_api_key").get_secret_value()
            ):
                raise ValueError(f"Set {name.upper()}_MODEL and {name.upper()}_API_KEY")
        return self
