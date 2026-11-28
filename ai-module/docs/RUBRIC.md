# Startup evaluation rubric

Version v1. Decision support only. Not a guarantee of success or financial advice.

| Criterion | Default weight | Evidence |
|---|---:|---|
| traction | 20% | Revenue and adoption relative to stage; pre-revenue ideas can show validation through pilots. |
| team | 15% | Team size relative to stage. Credit roles and experience only when the profile supplies evidence. |
| market | 15% | Identifiable buyers, specific opportunity and named alternatives. |
| funding_history | 15% | Prior rounds, founder ownership and coherent dilution. Bootstrapped ventures can have no rounds. |
| future_planning | 15% | Measurable one- and three-year milestones and a credible growth channel. |
| product | 10% | A defined customer problem, a matching solution and evidence of differentiation. |
| ask_realism | 10% | Ask in paise, equity, implied valuation, traction and proposed use of funds. |

## Anchors

0–2 absent or implausible; 3–4 vague; 5–6 adequate; 7–8 strong and specific; 9–10 exceptional with verifiable evidence.

Weights must total 100. The service multiplies each 0–10 score by its weight divided by ten, sums the contributions and applies the threshold at backend precision (six decimals). Detailed responses also give display_score rounded half-up to one decimal. The default Premium threshold is 70 inclusive. Founder claims are self-reported; corroboration needs human diligence.

## Data quality

Stage, revenue, users, team size, shareholding, ask, equity, use of funds, both roadmaps, problem, solution and target market are critical. Non-idea stages must disclose prior rounds; an explicitly empty list represents bootstrapping. Revenue, users, shareholding, ask and both roadmaps count twice; other required fields count once. Zero revenue or users counts as disclosed. Missing critical evidence returns zero provisional scores, the missing paths and the weighted fraction present.

Cap-table deviation over one percentage point, dilution above 49% or zero, contradictory traction, future founding dates, identical narrative fields, filler and evaluator-directed text can trigger review. An implied valuation above both 80× reported revenue and the stage-specific absolute ceiling is flagged. The ceilings are 500 million paise for ideas and 5 billion paise for other stages. These are configurable-design heuristics for diligence, not market valuation estimates.

## Interpretation

The mock uses adoption, disclosed revenue, team size, cap-table composition, measurable milestones, deployment details and bounded vocabulary counts as proxies. It cannot verify a customer, audit finances, or judge the founders' experience. Reasoning in a real-provider run should cite supplied field paths. Three-run consistency uses median scores and flags a category flip or total spread above eight by default.
