import { Router } from "express";
import { z } from "zod";
import { db } from "../../lib/db.js";
import { fail, route, subject } from "../../lib/http.js";
import { criteria } from "../ai/scoring.js";
import { live } from "./accessPolicy.js";

const evaluationFields = {
  id: true,
  total_score: true,
  criteria_scores: true,
} as const;
const eligible = { ...live, is_flagged: false };
const approval = z
  .object({
    evaluation_id: z.number().int().positive(),
    company_name: z.string().min(1),
  })
  .strict();

function scorecard(
  company_name: string,
  evaluation: { total_score: number; criteria_scores: unknown },
) {
  const scores = z
    .record(z.string(), z.unknown())
    .parse(evaluation.criteria_scores);
  return {
    company_name,
    total_score: evaluation.total_score,
    criteria_scores: Object.fromEntries(
      criteria.map((key) => [
        key,
        z.number().min(0).max(10).parse(scores[key]),
      ]),
    ),
  };
}

export const publicSpotlight = route(async (_req, res) => {
  const row = await db.founder.findFirst({
    where: {
      ...eligible,
      spotlight_company_name: { equals: db.founder.fields.company_name },
      spotlight_evaluation_id: {
        equals: db.founder.fields.current_ai_evaluation_id,
      },
    },
    select: {
      company_name: true,
      current_ai_evaluation: { select: evaluationFields },
    },
    orderBy: [
      { current_ai_evaluation: { total_score: "desc" } },
      { id: "asc" },
    ],
  });
  res
    .set("Cache-Control", "no-store")
    .json({
      data:
        row?.company_name && row.current_ai_evaluation
          ? scorecard(row.company_name, row.current_ai_evaluation)
          : null,
    });
});

export const founderSpotlight = Router();
founderSpotlight.get(
  "/spotlight",
  route(async (_req, res) => {
    const row = await db.founder.findUnique({
      where: { user_id: subject(res).id },
      select: {
        company_name: true,
        status: true,
        is_flagged: true,
        spotlight_evaluation_id: true,
        spotlight_company_name: true,
        current_ai_evaluation: { select: evaluationFields },
      },
    });
    const evaluation = row?.current_ai_evaluation;
    const preview =
      row?.status === "live" &&
      !row.is_flagged &&
      row.company_name &&
      evaluation
        ? {
            evaluation_id: evaluation.id,
            ...scorecard(row.company_name, evaluation),
          }
        : null;
    res
      .set("Cache-Control", "no-store")
      .json({
        data: {
          preview,
          has_consent: row?.spotlight_evaluation_id != null,
          approved:
            !!preview &&
            row?.spotlight_evaluation_id === preview.evaluation_id &&
            row.spotlight_company_name === preview.company_name,
        },
      });
  }),
);

founderSpotlight.put(
  "/spotlight",
  route(async (req, res) => {
    const { evaluation_id, company_name } = approval.parse(req.body);
    const { count } = await db.founder.updateMany({
      where: {
        ...eligible,
        user_id: subject(res).id,
        company_name,
        current_ai_evaluation_id: evaluation_id,
      },
      data: {
        spotlight_evaluation_id: evaluation_id,
        spotlight_company_name: company_name,
      },
    });
    if (!count)
      fail(
        409,
        "SPOTLIGHT_CHANGED",
        "Refresh and review your current public preview.",
      );
    res.json({ data: { approved: true } });
  }),
);

founderSpotlight.delete(
  "/spotlight",
  route(async (_req, res) => {
    await db.founder.updateMany({
      where: { user_id: subject(res).id },
      data: { spotlight_evaluation_id: null, spotlight_company_name: null },
    });
    res.json({ data: { approved: false } });
  }),
);
