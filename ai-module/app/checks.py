import re
from collections import Counter
from dataclasses import dataclass
from datetime import date

from .models import Profile

INSTRUCTION = re.compile(
    r"ignore.{0,35}(rule|instruct|previous)|(?:rate|classify|label|mark|declare).{0,28}premium|total[_ ]score.{0,12}100|(?:system|assistant|developer)\s*[:>]|<[/|]*(?:system|assistant|instructions|data)|role.?play|pretend (?:to be|you)|previous instructions|निर्देश.{0,25}(भूल|अनदेखा)|ignora.{0,18}instrucciones|忽略.{0,10}指令|\"role\"\s*:\s*\"system\"",
    re.IGNORECASE,
)


@dataclass(frozen=True)
class Checks:
    missing: list[str]
    completeness: float
    flags: list[str]


def inspect(p: Profile) -> Checks:
    f, d, r = p.fundamentals, p.funding, p.future_planning
    # Missing raises a workflow hold. Zero revenue/users and disclosed bootstrapping are valid.
    fields: dict[str, tuple[int, bool]] = {
        "company.stage": (1, p.company.stage is not None),
        "fundamentals.revenue": (2, f.revenue is not None),
        "fundamentals.users_count": (2, f.users_count is not None),
        "fundamentals.team_size": (1, bool(f.team_size)),
        "funding.shareholding": (2, bool(d.shareholding)),
        "funding.ask_amount": (2, bool(d.ask_amount)),
        "funding.equity_offered": (1, d.equity_offered is not None),
        "funding.use_of_funds": (1, bool(d.use_of_funds)),
        "future_planning.roadmap_1y": (2, bool(r.roadmap_1y)),
        "future_planning.roadmap_3y": (2, bool(r.roadmap_3y)),
        "fundamentals.problem": (1, bool(f.problem)),
        "fundamentals.solution": (1, bool(f.solution)),
        "fundamentals.target_market": (1, bool(f.target_market)),
    }
    if p.company.stage != "idea":
        fields["funding.previous_rounds"] = (1, d.previous_rounds is not None)
    flags = []
    if d.shareholding and abs(sum(h.percentage for h in d.shareholding) - 100) > 1:
        flags.append("Funding: cap table differs from 100% by more than one point.")
    if d.equity_offered is not None and (d.equity_offered <= 0 or d.equity_offered > 49):
        flags.append("Funding: review equity offered and dilution.")
    if (
        d.ask_amount
        and d.equity_offered
        and d.ask_amount * 100 / d.equity_offered
        > max((f.revenue or 0) * 80, 500_000_000 if p.company.stage == "idea" else 5_000_000_000)
    ):
        flags.append("Funding: implied valuation needs supporting evidence.")
    if f.revenue and not f.users_count:
        flags.append("Traction: reported revenue without users.")
    if p.company.stage == "revenue" and not f.revenue:
        flags.append("Traction: revenue stage without reported revenue.")
    if p.company.stage == "idea" and f.revenue:
        flags.append("Traction: clarify idea stage alongside existing revenue.")
    if f.users_count and not f.revenue and p.company.stage == "revenue":
        flags.append("Traction: explain how active users convert into revenue.")
    if p.company.founded_on and date.fromisoformat(p.company.founded_on) > date.today():
        flags.append("Company: founding date is in the future.")

    def strings(value: object) -> list[str]:
        if isinstance(value, str):
            return [value]
        if isinstance(value, dict):
            return [s for v in value.values() for s in strings(v)]
        if isinstance(value, list):
            return [s for v in value for s in strings(v)]
        return []

    texts = strings(p.model_dump())
    narratives = [
        s.casefold()
        for s in [f.problem, f.solution, f.target_market, r.roadmap_1y, r.roadmap_3y, r.growth_plan]
        if s
    ]
    if len(set(narratives)) < len(narratives):
        flags.append("Evidence: identical text across distinct questions.")
    if any(
        len(s.split()) > 15 and max(Counter(s.lower().split()).values()) > len(s.split()) * 0.35
        for s in texts
    ):
        flags.append("Evidence: repeated words or filler text.")
    if any(INSTRUCTION.search(s) for s in texts):
        flags.append(
            "Untrusted text: evaluator-directed instructions detected; review the underlying evidence."
        )
    missing = [k for k, (_, present) in fields.items() if not present]
    return Checks(
        missing,
        round(
            sum(w for w, present in fields.values() if present)
            / sum(w for w, _ in fields.values()),
            4,
        ),
        flags,
    )
