import { z } from "zod";
import { clean, https } from "../../lib/http.js";
const number = z.number().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const percent = z.number().min(0).max(100);
const file = z
  .string()
  .regex(/^\/files\/[1-9]\d*$/)
  .refine((s) => Number(s.slice(7)) <= 2147483647, "Invalid file id");
export const profileBody = z
  .object({
    company_name: clean(160),
    tagline: clean(200),
    logo_url: z.union([file, z.string().regex(/^\/logos\/[a-z0-9-]+\.svg$/)]).nullable(),
    sector: clean(80),
    stage: z.enum(["idea", "mvp", "revenue"]),
    location: clean(120),
    founded_on: z
      .string()
      .date()
      .transform((s) => new Date(s)),
    website: https,
    problem: clean(),
    solution: clean(),
    target_market: clean(),
    business_model: clean(),
    revenue: number,
    users_count: number.max(2147483647),
    team_size: number.min(1).max(2147483647),
    ask_amount: number.positive(),
    equity_offered: percent,
    use_of_funds: clean(),
    roadmap_1y: clean(),
    roadmap_3y: clean(),
    growth_plan: clean(),
    competitors: clean(),
    deck_url: file,
    financials_url: file,
    video_url: z.union([file, https]),
    funding_history: z
      .array(
        z
          .object({
            round_name: clean(80),
            amount: number,
            investors: clean(300),
            raised_on: z
              .string()
              .date()
              .transform((s) => new Date(s))
              .optional(),
          })
          .strict(),
      )
      .max(100),
    shareholding: z
      .array(
        z
          .object({ holder_name: clean(120), percentage: percent.positive() })
          .strict(),
      )
      .max(100)
      .refine(
        (rows) =>
          !rows.length ||
          Math.abs(rows.reduce((n, r) => n + r.percentage, 0) - 100) < 0.01,
        "Shares must sum to 100%",
      ),
  })
  .partial()
  .strict();
export const weights = {
  company_name: 5,
  sector: 4,
  stage: 4,
  location: 4,
  problem: 7,
  solution: 7,
  target_market: 5,
  business_model: 5,
  revenue: 5,
  users_count: 4,
  team_size: 4,
  ask_amount: 6,
  equity_offered: 4,
  use_of_funds: 5,
  roadmap_1y: 6,
  roadmap_3y: 6,
  growth_plan: 6,
  competitors: 4,
  shareholding: 5,
  video_url: 4,
};
export function completion(p: Record<string, unknown>) {
  const missing = Object.keys(weights).filter(
    (k) =>
      p[k] == null || p[k] === "" || (Array.isArray(p[k]) && p[k].length === 0),
  );
  return {
    missing,
    percent:
      100 - missing.reduce((n, k) => n + weights[k as keyof typeof weights], 0),
  };
}
export function missingRequired(p: Record<string, unknown>) {
  return completion(p).missing.filter((f) => f !== "video_url");
}
