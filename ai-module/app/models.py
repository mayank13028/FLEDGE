import re
from datetime import date
from typing import Annotated, Generic, Literal, TypeVar

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class Strict(BaseModel):
    model_config = ConfigDict(
        extra="forbid", strict=True, str_strip_whitespace=True, allow_inf_nan=False
    )


PRIVATE = re.compile(
    r"[\w.+-]+@[\w.-]+\.[a-z]{2,}|(?:https?|ftp)://|(?:\+?\d[\s()-]*){10,15}(?!\d)|(?:password|api[_ -]?key|passwd)\s*[:=]",
    re.IGNORECASE,
)


def validate_tree(value: object, limit: int) -> None:
    if isinstance(value, str):
        if len(value) > limit or PRIVATE.search(value):
            raise ValueError("Field contains private data or exceeds length limit")
    elif isinstance(value, dict):
        for item in value.values():
            validate_tree(item, limit)
    elif isinstance(value, list):
        for item in value:
            validate_tree(item, limit)


class Input(Strict):
    @model_validator(mode="before")
    @classmethod
    def private(cls, value: object) -> object:
        validate_tree(value, 4000)
        return value


Count = Annotated[int, Field(ge=0, le=9007199254740991)]
Pct = Annotated[float, Field(ge=0, le=100)]
Rating = Annotated[float, Field(ge=0, le=10)]
Reason = Annotated[str, Field(min_length=1, max_length=700)]
Stage = Literal["idea", "mvp", "revenue"]


class Company(Input):
    name: str = ""
    sector: str = ""
    stage: Stage | None = None
    location: str = ""
    founded_on: str = ""

    @field_validator("founded_on")
    @classmethod
    def valid_date(cls, v: str) -> str:
        if v:
            date.fromisoformat(v)
        return v


class Fundamentals(Input):
    problem: str = ""
    solution: str = ""
    target_market: str = ""
    business_model: str = ""
    revenue: Count | None = None
    users_count: Count | None = None
    team_size: Count | None = None


class Round(Input):
    round: str
    amount: Count
    investors: str


class Holding(Input):
    holder: str
    percentage: Pct


class Funding(Input):
    previous_rounds: Annotated[list[Round], Field(max_length=100)] | None = None
    shareholding: Annotated[list[Holding], Field(max_length=100)] | None = None
    ask_amount: Count | None = None
    equity_offered: Pct | None = None
    use_of_funds: str = ""


class Future(Input):
    roadmap_1y: str = ""
    roadmap_3y: str = ""
    growth_plan: str = ""
    competitors: str = ""


class Profile(Input):
    startup_id: Annotated[int, Field(gt=0)]
    company: Company = Field(default_factory=Company)
    fundamentals: Fundamentals = Field(default_factory=Fundamentals)
    funding: Funding = Field(default_factory=Funding)
    future_planning: Future = Field(default_factory=Future)


T = TypeVar("T")


class Criteria(Strict, Generic[T]):
    traction: T
    team: T
    market: T
    funding_history: T
    future_planning: T
    product: T
    ask_realism: T


class Assessment(Strict):
    criteria_scores: Criteria[Rating]
    criteria_reasons: Criteria[Reason]
    summary: Annotated[str, Field(min_length=1, max_length=1500)]
    strengths: Annotated[list[Reason], Field(max_length=10)]
    risks: Annotated[list[Reason], Field(max_length=10)]


class Result(Strict):
    startup_id: int
    criteria_scores: Criteria[Rating]
    criteria_reasons: Criteria[Reason]
    total_score: float
    category: str
    summary: str
    strengths: list[str]
    risks: list[str]
    missing_fields: list[str]
    data_completeness: float
    model_name: str
    rubric_version: str


class Detailed(Result):
    display_score: float
    improvement_tips: list[str]
    needs_human_review: bool
    review_reasons: list[str]
    disclaimer: str
