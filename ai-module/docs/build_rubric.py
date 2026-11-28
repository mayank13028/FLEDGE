"""Regenerate docs/RUBRIC.md via python -m docs.build_rubric."""

from pathlib import Path

from app.rubric import ANCHORS, CRITERIA, DISCLAIMER, VERSION


def render() -> str:
    rows = [f"| {key} | {weight}% | {measure} |" for key, (weight, measure) in CRITERIA.items()]
    return "\n".join(
        [
            "# Startup evaluation rubric",
            "",
            f"Version {VERSION}. {DISCLAIMER}",
            "",
            "| Criterion | Default weight | Evidence |",
            "|---|---:|---|",
            *rows,
            "",
            "## Anchors",
            "",
            ANCHORS,
            "",
            "Weights must total 100. The service multiplies each 0–10 score by its weight divided by ten, sums the contributions and applies the threshold at backend precision (six decimals). Detailed responses also give display_score rounded half-up to one decimal. The default Premium threshold is 70 inclusive. Founder claims are self-reported; corroboration needs human diligence.",
            "",
            "## Data quality",
            "",
            "Stage, revenue, users, team size, shareholding, ask, equity, use of funds, both roadmaps, problem, solution and target market are critical. Non-idea stages must disclose prior rounds; an explicitly empty list represents bootstrapping. Revenue, users, shareholding, ask and both roadmaps count twice; other required fields count once. Zero revenue or users counts as disclosed. Missing critical evidence returns zero provisional scores, the missing paths and the weighted fraction present.",
            "",
            "Cap-table deviation over one percentage point, dilution above 49% or zero, contradictory traction, future founding dates, identical narrative fields, filler and evaluator-directed text can trigger review. An implied valuation above both 80× reported revenue and the stage-specific absolute ceiling is flagged. The ceilings are 500 million paise for ideas and 5 billion paise for other stages. These are configurable-design heuristics for diligence, not market valuation estimates.",
            "",
            "## Interpretation",
            "",
            "The mock uses adoption, disclosed revenue, team size, cap-table composition, measurable milestones, deployment details and bounded vocabulary counts as proxies. It cannot verify a customer, audit finances, or judge the founders' experience. Reasoning in a real-provider run should cite supplied field paths. Three-run consistency uses median scores and flags a category flip or total spread above eight by default.",
            "",
        ]
    )


if __name__ == "__main__":
    Path(__file__).with_name("RUBRIC.md").write_text(render(), encoding="utf8")
