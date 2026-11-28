from dataclasses import dataclass
from typing import Protocol

from ..models import Assessment, Profile


@dataclass
class Run:
    assessment: Assessment
    input_tokens: int = 0
    output_tokens: int = 0


class LLMProvider(Protocol):
    model: str

    async def evaluate(self, profile: Profile, flags: list[str]) -> Run: ...


class ProviderError(Exception):
    pass
