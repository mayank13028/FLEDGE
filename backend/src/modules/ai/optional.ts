import { z } from "zod";
import { env } from "../../config/env.js";
import { logger } from "../../lib/logger.js";
async function optional<T>(
  path: string,
  enabled: boolean,
  input: unknown,
  schema: z.ZodType<T>,
): Promise<T | null> {
  if (!enabled || env.AI_MOCK || !env.AI_MODULE_URL) return null;
  try {
    const r = await fetch(env.AI_MODULE_URL.replace(/\/$/, "") + path, {
      method: "POST",
      headers: {
        Authorization: "Bearer " + env.AI_MODULE_API_KEY,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(input),
      signal: AbortSignal.timeout(env.AI_TIMEOUT_MS),
    });
    if (!r.ok) return null;
    return schema.parse(await r.json());
  } catch {
    logger.warn({ path }, "Optional AI endpoint unavailable");
    return null;
  }
}
export const recommend = (input: {
  interested_sectors: string[];
  preferred_stages: string[];
  candidates: {
    startup_id: number;
    sector: string | null;
    stage: string | null;
  }[];
}) =>
  optional(
    "/recommend",
    env.AI_RECOMMEND,
    input,
    z
      .object({ startup_ids: z.array(z.number().int().positive()).max(1000) })
      .strict(),
  );
export const tips = (input: {
  startup_id: number;
  criteria_scores: Record<string, number>;
  missing_fields: string[];
}) =>
  optional(
    "/tips",
    env.AI_TIPS,
    input,
    z
      .object({ improvement_tips: z.array(z.string().max(500)).max(20) })
      .strict(),
  );
