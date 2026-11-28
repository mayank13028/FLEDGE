import type { Prisma } from "@prisma/client";
import { Router } from "express";
import { db, sqlTable } from "../../lib/db.js";
import {
  fail,
  route,
  subject,
  pageFields,
  paging,
  paged,
} from "../../lib/http.js";
import { completion, profileBody } from "./profile.js";
import rateLimit from "express-rate-limit";
import { z } from "zod";
export const founder = Router();
const children = {
  round_startup_id: true,
  holding_startup_id: true,
  current_ai_evaluation: true,
} as const;
export const evaluationDto = (
  e: NonNullable<Awaited<ReturnType<typeof db.evaluation.findFirst>>>,
) => ({
  category: e.category,
  total_score: e.total_score,
  summary: e.summary,
  strengths: e.strengths,
  risks: e.risks,
  criteria_scores: e.criteria_scores,
  criteria_reasons: e.criteria_reasons,
  improvement_tips: e.improvement_tips,
  missing_fields: e.missing_fields,
  data_completeness: e.data_completeness,
  model_name: e.model_name,
  rubric_version: e.rubric_version,
  created_at: e.created_at,
});
export async function ownProfile(
  user_id: number,
  client: Prisma.TransactionClient = db,
) {
  const p = await client.founder.findUnique({
    where: { user_id },
    include: children,
  });
  if (!p) fail(404, "NOT_FOUND", "Create a founder profile");
  const fields = Object.fromEntries(
    Object.keys(profileBody.shape)
      .filter((key) => key in p)
      .map((key) => [key, p[key as keyof typeof p]]),
  );
  return {
    ...fields,
    id: p.id,
    status: p.status,
    completion_pct: p.completion_pct,
    category_override: p.category_override,
    ai_evaluation:
      p.current_ai_evaluation && evaluationDto(p.current_ai_evaluation),
    funding_history: p.round_startup_id.map((r) => ({
      round_name: r.round_name,
      amount: r.amount,
      investors: r.investors,
      raised_on: r.raised_on,
    })),
    shareholding: p.holding_startup_id.map((r) => ({
      holder_name: r.holder_name,
      percentage: r.percentage,
    })),
  };
}
founder.get(
  "/profile",
  route(async (_req, res) => res.json(await ownProfile(subject(res).id))),
);
const save = route(async (req, res) => {
  const input = profileBody.parse(req.body),
    user_id = subject(res).id;
  const { funding_history, shareholding, ...fields } = input;
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM ${sqlTable("users")} WHERE id=${user_id} FOR UPDATE`;
    const existing = await tx.founder.findUnique({ where: { user_id } });
    if (existing?.status === "under_review")
      fail(409, "REVIEW_IN_PROGRESS", "Wait for the current evaluation");
    for (const [field, kind] of [
      ["logo_url", "logo"],
      ["deck_url", "deck"],
      ["financials_url", "financials"],
      ["video_url", "video"],
    ] as const) {
      const link = fields[field];
      if (
        link?.startsWith("/files/") &&
        !(await tx.file.count({
          where: { id: Number(link.slice(7)), kind, owner_user_id: user_id },
        }))
      )
        fail(422, "INVALID_FILE", "Select an uploaded " + kind);
    }
    const p = await tx.founder.upsert({
      where: { user_id },
      create: { ...fields, user_id },
      update: {
        ...fields,
        status: "draft",
        current_ai_evaluation_id: null,
        category_override: null,
      },
    });
    if (funding_history) {
      await tx.round.deleteMany({ where: { startup_id: p.id } });
      await tx.round.createMany({
        data: funding_history.map((r) => ({ ...r, startup_id: p.id })),
      });
    }
    if (shareholding) {
      await tx.holding.deleteMany({ where: { startup_id: p.id } });
      await tx.holding.createMany({
        data: shareholding.map((r) => ({ ...r, startup_id: p.id })),
      });
    }
    const { percent } = completion({
      ...p,
      shareholding: await tx.holding.findMany({ where: { startup_id: p.id } }),
    });
    await tx.founder.update({
      where: { id: p.id },
      data: { completion_pct: percent },
    });
  });
  res.json(await ownProfile(user_id));
});
founder.post("/profile", save);
founder.put("/profile", save);
founder.post(
  "/profile/submit",
  rateLimit({
    windowMs: 600000,
    limit: 10,
    message: {
      error: {
        code: "RATE_LIMIT",
        message: "Submission limit reached",
        details: [],
      },
    },
  }),
  route(async (_req, res) => {
    const uid = subject(res).id;
    await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM ${sqlTable("users")} WHERE id=${uid} FOR UPDATE`;
      const p = await tx.founder.findUnique({
        where: { user_id: uid },
        include: { holding_startup_id: true },
      });
      const { missing } = completion({
        ...p,
        shareholding: p?.holding_startup_id,
      });
      const requiredMissing = missing.filter((f) => f !== "video_url");
      if (!p || requiredMissing.length)
        fail(
          422,
          "INCOMPLETE_PROFILE",
          "Complete the required fields",
          requiredMissing,
        );
      if (p.status === "under_review") return;
      await tx.founder.update({
        where: { id: p.id },
        data: { status: "under_review", submitted_at: new Date() },
      });
      await tx.job.create({ data: { startup_id: p.id } });
    });
    res.status(202).json({ status: "under_review" });
  }),
);
founder.get(
  "/ai-evaluation/history",
  route(async (req, res) => {
    const p = z.object(pageFields).strict().parse(req.query),
      where = { startup: { user_id: subject(res).id } };
    const [rows, total] = await db.$transaction([
      db.evaluation.findMany({ where, ...paging(p), orderBy: { id: "desc" } }),
      db.evaluation.count({ where }),
    ]);
    res.json(paged(rows.map(evaluationDto), total, p));
  }),
);
