import { z } from "zod";
import { env } from "../../config/env.js";
import { db } from "../../lib/db.js";
export const weights = {
  traction: 20,
  team: 15,
  market: 15,
  funding_history: 15,
  future_planning: 15,
  product: 10,
  ask_realism: 10,
};
export type Scores = typeof weights;
export const criteria = Object.keys(weights) as (keyof Scores)[];
function shape<T extends z.ZodTypeAny>(s: T) {
  return Object.fromEntries(criteria.map((k) => [k, s])) as Record<
    keyof Scores,
    T
  >;
}
export const weightSchema = z
  .object(shape(z.number().min(0).max(100)))
  .strict()
  .refine(
    (v) => Math.abs(Object.values(v).reduce((a, b) => a + b, 0) - 100) < 0.0001,
    "Weights must sum to 100",
  );
export const settingsSchema = z
  .object({
    premium_threshold: z.number().min(0).max(100),
    rubric_weights: weightSchema,
    monthly_price_inr: z.number().int().positive().max(10000000),
    annual_price_inr: z.number().int().positive().max(10000000),
  })
  .strict();
export async function settings() {
  const row = await db.setting.findUnique({ where: { key: "platform" } });
  return settingsSchema.parse(
    row?.value ?? {
      premium_threshold: env.PREMIUM_THRESHOLD,
      rubric_weights: weights,
      monthly_price_inr: env.PLAN_MONTHLY_PRICE_INR,
      annual_price_inr: env.PLAN_ANNUAL_PRICE_INR,
    },
  );
}
const text = z.string().max(4000);
export const resultSchema = z
  .object({
    startup_id: z.number().int().positive(),
    criteria_scores: z.object(shape(z.number().min(0).max(10))).strict(),
    criteria_reasons: z.object(shape(text)).strict(),
    total_score: z.number().min(0).max(100),
    category: z.enum(["normal", "premium"]),
    summary: text,
    strengths: z.array(text).max(50),
    risks: z.array(text).max(50),
    missing_fields: z.array(text).max(100),
    data_completeness: z.number().min(0).max(1),
    model_name: text,
    rubric_version: text,
  })
  .strict();
export function score(scores: Scores, w = weights, threshold = 70) {
  const total_score =
    Math.round(
      criteria.reduce((sum, k) => sum + (scores[k] * w[k]) / 10, 0) * 1e6,
    ) / 1e6;
  return {
    total_score,
    category:
      total_score >= threshold ? ("premium" as const) : ("normal" as const),
  };
}
export const median = (values: number[]) => {
  const v = [...values].sort((a, b) => a - b),
    i = Math.floor(v.length / 2);
  return v.length % 2 ? v[i] : (v[i - 1] + v[i]) / 2;
};
