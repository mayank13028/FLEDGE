import type { Founder, Round, Holding } from "@prisma/client";
import { criteria, score } from "./scoring.js";
import { env } from "../../config/env.js";
const scrub = (s: string | null) =>
  (s ?? "")
    .replace(/[\u0000-\u001f]/g, " ")
    .replace(/[\p{L}\p{N}_.+-]+@[\p{L}\p{N}_.-]+\.[A-Za-z]{2,}/gu, "[redacted]")
    .replace(/(?:https?|ftp):\/\//gi, "[redacted]")
    .replace(/(?:password|api[_ -]?key|passwd)\s*[:=]/gi, "[redacted]")
    .replace(/(?:\+?\d[\s()-]*){10,}/g, "[redacted]");
export function payload(
  p: Founder & { round_startup_id: Round[]; holding_startup_id: Holding[] },
) {
  return {
    startup_id: p.id,
    company: {
      name: scrub(p.company_name),
      sector: scrub(p.sector),
      stage: p.stage,
      location: scrub(p.location),
      founded_on: p.founded_on?.toISOString().slice(0, 10) ?? "",
    },
    fundamentals: {
      problem: scrub(p.problem),
      solution: scrub(p.solution),
      target_market: scrub(p.target_market),
      business_model: scrub(p.business_model),
      revenue: Number(p.revenue),
      users_count: p.users_count ?? 0,
      team_size: p.team_size ?? 0,
    },
    funding: {
      previous_rounds: p.round_startup_id.map((r) => ({
        round: scrub(r.round_name),
        amount: Number(r.amount),
        investors: scrub(r.investors),
      })),
      shareholding: p.holding_startup_id.map((r) => ({
        holder: scrub(r.holder_name),
        percentage: r.percentage,
      })),
      ask_amount: Number(p.ask_amount),
      equity_offered: p.equity_offered,
      use_of_funds: scrub(p.use_of_funds),
    },
    future_planning: {
      roadmap_1y: scrub(p.roadmap_1y),
      roadmap_3y: scrub(p.roadmap_3y),
      growth_plan: scrub(p.growth_plan),
      competitors: scrub(p.competitors),
    },
  };
}
export type ProfileInput = ReturnType<typeof payload>;
export function mockEvaluator(p: ProfileInput) {
  const f = p.fundamentals,
    d = p.funding,
    r = p.future_planning;
  const extent = (s: string) => Math.min(10, 2 + Math.floor(s.length / 25));
  const scores = {
    traction: Math.min(
      10,
      Math.round(
        Math.log10(1 + f.revenue / 100) + Math.log10(1 + f.users_count),
      ),
    ),
    team: Math.min(10, 3 + f.team_size),
    market: extent(f.target_market),
    funding_history: Math.min(
      10,
      (Math.abs(d.shareholding.reduce((s, h) => s + h.percentage, 0) - 100) <
      0.01
        ? 6
        : 1) +
        2 * d.previous_rounds.length,
    ),
    future_planning: extent(r.roadmap_1y + r.roadmap_3y + r.growth_plan),
    product: extent(f.problem + f.solution),
    ask_realism:
      d.ask_amount > 0 &&
      d.equity_offered &&
      d.ask_amount <=
        Math.max(
          f.revenue * 10,
          p.company.stage === "idea" ? 50000000 : 100000000,
        )
        ? 8
        : 4,
  };
  const criteria_reasons = {
    traction: "Based on reported revenue and user count.",
    team: "Based on reported team size.",
    market: "Based on detail in the target market description.",
    funding_history: "Based on cap table coverage and previous rounds.",
    future_planning: "Based on detail in the roadmaps and growth plan.",
    product: "Based on the problem and solution descriptions.",
    ask_realism: "Based on ask size, equity offered, stage and revenue.",
  };
  return {
    startup_id: p.startup_id,
    criteria_scores: scores,
    criteria_reasons,
    ...score(scores),
    summary:
      "Rule-based evaluation of the submitted company fundamentals and plans.",
    strengths: criteria
      .filter((k) => scores[k] >= 7)
      .map((k) => k + ": " + criteria_reasons[k]),
    risks: criteria
      .filter((k) => scores[k] < 7)
      .map((k) => k + ": " + criteria_reasons[k]),
    missing_fields: [],
    data_completeness: 1,
    model_name: "mock-rules-v1",
    rubric_version: env.RUBRIC_VERSION,
  };
}
