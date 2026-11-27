import { env } from "../../config/env.js";
import { logger } from "../../lib/logger.js";
import { mockEvaluator, type ProfileInput } from "./mockEvaluator.js";
import { resultSchema } from "./scoring.js";
let failures = 0,
  openUntil = 0;
export async function evaluate(input: ProfileInput) {
  if (env.AI_MOCK || !env.AI_MODULE_URL)
    return resultSchema.parse(mockEvaluator(input));
  if (Date.now() < openUntil)
    throw new Error("Evaluation service temporarily unavailable");
  for (let i = 0; i <= env.AI_MAX_RETRIES; i++) {
    try {
      const response = await fetch(
        env.AI_MODULE_URL.replace(/\/$/, "") + "/evaluate",
        {
          method: "POST",
          headers: {
            Authorization: "Bearer " + env.AI_MODULE_API_KEY,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(input),
          signal: AbortSignal.timeout(env.AI_TIMEOUT_MS),
        },
      );
      if (!response.ok) throw new Error("Evaluation service rejected request");
      const result = resultSchema.parse(await response.json());
      if (result.startup_id !== input.startup_id)
        throw new Error("Unexpected startup id");
      failures = 0;
      return result;
    } catch {
      logger.warn({ attempt: i + 1 }, "Evaluation request failed");
    }
  }
  if (++failures >= 3) openUntil = Date.now() + 30000;
  throw new Error("Evaluation service unavailable");
}
