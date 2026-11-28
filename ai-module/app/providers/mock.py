import math
import re

from ..models import Assessment, Criteria, Profile
from .base import Run


def specific(text: str) -> bool:
    return bool(re.search(r"\b\d+(?:[.,]\d+)?\b", text))


def detail(text: str) -> int:
    # Numerical evidence and informative vocabulary; cap length credit.
    return int(len(set(re.findall(r"[^\W\d_]+", text.casefold()))) >= 9)


class Provider:
    model = "mock-rules-v1"

    async def evaluate(self, profile: Profile, flags: list[str]) -> Run:
        f, d, r = profile.fundamentals, profile.funding, profile.future_planning
        stage = profile.company.stage
        users = f.users_count or 0
        rupees = (f.revenue or 0) / 100
        adoption = min(3, math.floor(math.log10(1 + users)))
        traction = (
            5 + min(2, adoption)
            if stage == "idea"
            else 3 + adoption + min(3, math.floor(math.log10(1 + rupees) / 2))
        )
        team_size = f.team_size or 0
        team = min(
            8,
            4
            + int(team_size >= 2)
            + int(team_size >= 4)
            + int(team_size >= 6)
            + int(team_size >= 9),
        )
        market = (
            3
            + 2 * detail(f.target_market)
            + 2 * specific(f.target_market)
            + bool(r.competitors and detail(r.competitors))
        )
        cap = d.shareholding or []
        sane = abs(sum(h.percentage for h in cap) - 100) <= 1
        founder = sum(
            h.percentage for h in cap if re.search("found|promoter", h.holder, re.IGNORECASE)
        )
        funding = (
            3
            + 3 * sane
            + int(bool(d.previous_rounds))
            + int(founder >= 35)
            + int(sane and len(cap) > 1)
        )
        future = 2 + sum(
            detail(s) + specific(s) for s in (r.roadmap_1y, r.roadmap_3y, r.growth_plan)
        )
        product = (
            3
            + 2 * detail(f.problem)
            + 2 * detail(f.solution)
            + specific(f.solution)
            + detail(f.business_model)
        )
        ask = (
            3
            + 2 * int(0 < (d.equity_offered or 0) <= 30)
            + 2 * detail(d.use_of_funds)
            + specific(d.use_of_funds)
        )
        if any("valuation" in v for v in flags):
            ask = max(1, ask - 3)
        scores = Criteria[float](
            traction=traction,
            team=team,
            market=market,
            funding_history=funding,
            future_planning=future,
            product=product,
            ask_realism=ask,
        )
        reasons = Criteria[str](
            traction=f"fundamentals.users_count={users}, revenue={f.revenue} paise; evaluated at company.stage={stage}.",
            team=f"fundamentals.team_size={team_size}. Roles and experience require separate verification.",
            market=f"fundamentals.target_market contains {'a quantified segment' if specific(f.target_market) else 'no quantified segment'}; alternatives checked in future_planning.competitors.",
            funding_history=f"funding.shareholding totals {sum(h.percentage for h in cap):g}%; {len(d.previous_rounds or [])} prior rounds disclosed.",
            future_planning=f"future_planning.roadmap_1y and roadmap_3y contain {int(specific(r.roadmap_1y)) + int(specific(r.roadmap_3y))} quantified horizons.",
            product="fundamentals.problem and solution were checked for a concrete problem, proposed intervention and measurable outcome.",
            ask_realism=f"funding.ask_amount={d.ask_amount} paise for equity_offered={d.equity_offered}%; use_of_funds checked for measurable deployment.",
        )
        ranked = sorted(scores.model_dump(), key=lambda k: scores.model_dump()[k], reverse=True)
        return Run(
            Assessment(
                criteria_scores=scores,
                criteria_reasons=reasons,
                summary=f"The strongest reported dimension is {ranked[0].replace('_', ' ')}. Evidence for {ranked[-1].replace('_', ' ')} warrants closer review.",
                strengths=[getattr(reasons, k) for k in ranked if getattr(scores, k) >= 7][:3],
                risks=[getattr(reasons, k) for k in reversed(ranked) if getattr(scores, k) < 6][:3],
            )
        )
