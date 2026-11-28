"""Shared weights, evidence descriptors and deterministic score math."""

from collections.abc import Mapping
from decimal import ROUND_HALF_UP, Decimal

VERSION = "v1"
CRITERIA = {
    "traction": (
        20,
        "Revenue and adoption relative to stage; pre-revenue ideas can show validation through pilots.",
    ),
    "team": (
        15,
        "Team size relative to stage. Credit roles and experience only when the profile supplies evidence.",
    ),
    "market": (15, "Identifiable buyers, specific opportunity and named alternatives."),
    "funding_history": (
        15,
        "Prior rounds, founder ownership and coherent dilution. Bootstrapped ventures can have no rounds.",
    ),
    "future_planning": (
        15,
        "Measurable one- and three-year milestones and a credible growth channel.",
    ),
    "product": (
        10,
        "A defined customer problem, a matching solution and evidence of differentiation.",
    ),
    "ask_realism": (
        10,
        "Ask in paise, equity, implied valuation, traction and proposed use of funds.",
    ),
}
ANCHORS = "0–2 absent or implausible; 3–4 vague; 5–6 adequate; 7–8 strong and specific; 9–10 exceptional with verifiable evidence."
DISCLAIMER = "Decision support only. Not a guarantee of success or financial advice."
DEFAULT_WEIGHTS = {key: item[0] for key, item in CRITERIA.items()}


def score(
    scores: Mapping[str, float], weights: Mapping[str, float], threshold: float
) -> tuple[float, str]:
    value = sum(
        (Decimal(str(scores[k])) * Decimal(str(weights[k])) / 10 for k in CRITERIA), Decimal(0)
    )
    # Match the backend's threshold comparison before display rounding.
    rounded = float(value.quantize(Decimal("0.000001"), rounding=ROUND_HALF_UP))
    return rounded, "premium" if rounded >= threshold else "normal"


def display_score(value: float) -> float:
    return float(Decimal(str(value)).quantize(Decimal("0.1"), rounding=ROUND_HALF_UP))
