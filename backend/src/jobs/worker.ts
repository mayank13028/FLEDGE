import { tips } from "../modules/ai/optional.js";
import { randomUUID } from "node:crypto";
import { db, sqlTable } from "../lib/db.js";
import { logger } from "../lib/logger.js";
import { env } from "../config/env.js";
import { evaluate } from "../modules/ai/client.js";
import { payload } from "../modules/ai/mockEvaluator.js";
import { criteria, median, score, settings } from "../modules/ai/scoring.js";
import { emailNotice, notify } from "../modules/notifications/service.js";
export async function processJob() {
  const lease = new Date(
    Date.now() +
      Math.max(
        120000,
        env.AI_TIMEOUT_MS * (env.AI_MAX_RETRIES + 1) * env.AI_CONSISTENCY_RUNS +
          60000,
      ),
  );
  const [job] = await db.$queryRaw<
    { id: number; startup_id: number; attempts: number }[]
  >`UPDATE ${sqlTable("ai_jobs")} SET status='running',attempts=attempts+1,lease_until=${lease} WHERE id=(SELECT id FROM ${sqlTable("ai_jobs")} WHERE (status='queued' AND run_after<=NOW()) OR (status='running' AND lease_until<=NOW()) ORDER BY id LIMIT 1 FOR UPDATE SKIP LOCKED) RETURNING id,startup_id,attempts`;
  if (!job) return false;
  try {
    const p = await db.founder.findUniqueOrThrow({
        where: { id: job.startup_id },
        include: { round_startup_id: true, holding_startup_id: true },
      }),
      input = payload(p),
      cfg = await settings();
    const runs = [];
    for (let i = 0; i < env.AI_CONSISTENCY_RUNS; i++)
      runs.push(await evaluate(input));
    const first = runs[0],
      scores = { ...first.criteria_scores };
    for (const k of criteria)
      scores[k] = median(runs.map((r) => r.criteria_scores[k]));
    const totals = runs.map((r) =>
      score(r.criteria_scores, cfg.rubric_weights, cfg.premium_threshold),
    );
    if (
      runs.some(
        (r, i) =>
          r.category !== totals[i].category ||
          Math.abs(r.total_score - totals[i].total_score) > 0.001,
      )
    )
      logger.warn({ jobId: job.id }, "Recomputed evaluation score differs");
    const missing = [...new Set(runs.flatMap((r) => r.missing_fields))],
      completeness = Math.min(...runs.map((r) => r.data_completeness)),
      outcome = score(scores, cfg.rubric_weights, cfg.premium_threshold);
    const flagged =
      Math.max(...totals.map((s) => s.total_score)) -
        Math.min(...totals.map((s) => s.total_score)) >
      env.AI_CONSISTENCY_MAX_SPREAD;
    const status =
      missing.length || completeness < 0.6 ? "needs_improvement" : "live";
    const message =
      "Your startup evaluation is ready. Profile status: " + status + ".";
    const advice = await tips({
      startup_id: p.id,
      criteria_scores: scores,
      missing_fields: missing,
    });
    const completed = await db.$transaction(async (tx) => {
      const claim = await tx.job.updateMany({
        where: { id: job.id, status: "running", attempts: job.attempts },
        data: { status: "done", finished_at: new Date(), lease_until: null },
      });
      if (!claim.count) return false;
      const e = await tx.evaluation.create({
        data: {
          startup_id: p.id,
          ...outcome,
          criteria_scores: scores,
          criteria_reasons: first.criteria_reasons,
          summary: first.summary,
          strengths: first.strengths,
          risks: first.risks,
          data_completeness: completeness,
          missing_fields: missing,
          model_name: first.model_name,
          rubric_version: first.rubric_version,
          improvement_tips: advice?.improvement_tips ?? [
            ...missing.map((k) => "Complete " + k),
            ...criteria
              .filter((k) => scores[k] < 6)
              .map(
                (k) => "Provide more evidence for " + k.replaceAll("_", " "),
              ),
          ],
        },
      });
      await tx.founder.update({
        where: { id: p.id },
        data: {
          status,
          current_ai_evaluation_id: e.id,
          ...(flagged ? { is_flagged: true } : {}),
        },
      });
      await notify(tx, p.user_id, "ai_result_ready", message);
      return true;
    });
    if (completed) await emailNotice(p.user_id, "ai_result_ready", message);
  } catch (err) {
    const safeError =
      err instanceof Error && err.message.startsWith("Evaluation service")
        ? err.message
        : "Evaluation failed";
    await db.$transaction(async (tx) => {
      const terminal = job.attempts >= 3;
      const updated = await tx.job.updateMany({
        where: { id: job.id, status: "running", attempts: job.attempts },
        data: {
          status: terminal ? "failed" : "queued",
          last_error: safeError,
          lease_until: null,
          finished_at: terminal ? new Date() : null,
          run_after: new Date(Date.now() + 1000 * 2 ** job.attempts),
        },
      });
      if (terminal && updated.count) {
        await tx.founder.updateMany({
          where: { id: job.startup_id, status: "under_review" },
          data: { status: "draft" },
        });
        const founder = await tx.founder.findUnique({
          where: { id: job.startup_id },
          select: { user_id: true },
        });
        const admins = await tx.user.findMany({
          where: { role: "admin", is_active: true },
          select: { id: true },
        });
        await tx.notification.createMany({
          data: admins.map((a) => ({
            user_id: a.id,
            type: "evaluation_failed",
            message: "Startup evaluation needs review",
            meta: {
              startup_id: job.startup_id,
              job_id: job.id,
              last_error: safeError,
            },
          })),
        });
        if (founder)
          await notify(
            tx,
            founder.user_id,
            "evaluation_failed",
            "Your startup evaluation could not be completed. Please review and resubmit your profile.",
            { startup_id: job.startup_id },
          );
      }
    });
  }
  return true;
}
export function startWorker() {
  let busy = false;
  const workerId = randomUUID();
  const timer = setInterval(async () => {
    if (busy) return;
    busy = true;
    try {
      await processJob();
    } catch {
      logger.error({ workerId }, "Worker poll failed");
    } finally {
      busy = false;
    }
  }, 3000);
  timer.unref();
  return () => clearInterval(timer);
}
