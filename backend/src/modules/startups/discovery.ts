import { recommend } from "../ai/optional.js";
import { z } from "zod";
import type { Prisma, Category } from "@prisma/client";
import { db, sqlTable } from "../../lib/db.js";
import { pageFields, paged, paging, clean } from "../../lib/http.js";
import {
  category,
  live,
  verifiedInvestor,
  subscribed,
} from "./accessPolicy.js";
const multi = <T extends z.ZodTypeAny>(s: T) =>
  z.preprocess((v) => (Array.isArray(v) ? v : [v]), z.array(s).max(30));
export const filters = z
  .object({
    ...pageFields,
    sector: multi(clean(80)).optional(),
    stage: multi(z.enum(["idea", "mvp", "revenue"])).optional(),
    location: clean(120).optional(),
    ask_min: z.coerce.number().int().nonnegative().safe().optional(),
    ask_max: z.coerce.number().int().nonnegative().safe().optional(),
    category: z.enum(["normal", "premium"]).optional(),
    q: clean(160).optional(),
    sort: z
      .enum(["newest", "ask_asc", "ask_desc", "score_desc"])
      .default("newest"),
  })
  .strict();
export const cardSelect = {
  id: true,
  company_name: true,
  logo_url: true,
  tagline: true,
  sector: true,
  stage: true,
  location: true,
  ask_amount: true,
  category_override: true,
  current_ai_evaluation: {
    select: {
      category: true,
      total_score: true,
      summary: true,
      strengths: true,
      risks: true,
    },
  },
} as const;
type Card = Prisma.FounderGetPayload<{ select: typeof cardSelect }>;
export const categoryFilter = (c: Category): Prisma.FounderWhereInput => ({
  OR: [
    { category_override: c },
    { category_override: null, current_ai_evaluation: { category: c } },
  ],
});
export function card(p: Card, access: boolean, teaser = false) {
  const label = category(p),
    base = { sector: p.sector, stage: p.stage, category: label },
    ask = Number(p.ask_amount ?? 0);
  if (teaser || (!access && label === "premium"))
    return {
      ...base,
      ...(teaser ? {} : { id: p.id }),
      locked: true,
      ask_range:
        ask < 100000000
          ? "under_10_lakh"
          : ask < 1000000000
            ? "10_lakh_to_1_crore"
            : "1_crore_and_above",
      tagline: "Startup seeking investment",
    };
  return {
    ...base,
    id: p.id,
    locked: false,
    company_name: p.company_name,
    logo_url: p.logo_url,
    tagline: p.tagline,
    location: p.location,
    ask_amount: ask,
    ai_evaluation: p.current_ai_evaluation && {
      ...p.current_ai_evaluation,
      category: label,
    },
  };
}
export async function discover(
  uid: number,
  f: z.infer<typeof filters>,
  mode: "list" | "saved" | "recent" | "recommend" = "list",
) {
  const investor = await verifiedInvestor(uid),
    access = await subscribed(investor.id);
  const and: Prisma.FounderWhereInput[] = [live];
  if (f.category) and.push(categoryFilter(f.category));
  if (f.sector) and.push({ sector: { in: f.sector, mode: "insensitive" } });
  if (f.stage) and.push({ stage: { in: f.stage } });
  if (f.location || f.q || f.ask_min !== undefined || f.ask_max !== undefined) {
    if (!access) and.push(categoryFilter("normal"));
    if (f.location)
      and.push({ location: { contains: f.location, mode: "insensitive" } });
    if (f.q) {
      const hits = await db.$queryRaw<
        { id: number }[]
      >`SELECT id FROM ${sqlTable("founder_profiles")} WHERE to_tsvector('simple',coalesce(company_name,'') || ' ' || coalesce(tagline,'') || ' ' || coalesce(problem,'') || ' ' || coalesce(solution,'')) @@ websearch_to_tsquery('simple',${f.q})`;
      and.push({ id: { in: hits.map((row) => row.id) } });
    }
    and.push({ ask_amount: { gte: f.ask_min, lte: f.ask_max } });
  }
  if (mode === "saved")
    and.push({ saved_startup_id: { some: { investor_id: investor.id } } });
  if (mode === "recent")
    and.push({ view_startup_id: { some: { investor_id: investor.id } } });
  const where = { AND: and };
  if (mode === "recommend" || mode === "recent") {
    const rows = await db.founder.findMany({
      where,
      select: {
        ...cardSelect,
        ...(mode === "recent"
          ? {
              view_startup_id: {
                where: { investor_id: investor.id },
                orderBy: { viewed_at: "desc" },
                take: 1,
                select: { viewed_at: true },
              },
            }
          : {}),
      },
    });
    const rank = (p: (typeof rows)[number]) =>
      mode === "recent"
        ? p.view_startup_id[0].viewed_at.getTime()
        : (investor.interested_sectors.some(
            (s) => s.toLowerCase() === p.sector?.toLowerCase(),
          )
            ? 200
            : 0) +
          (p.stage && investor.preferred_stages.includes(p.stage) ? 100 : 0) +
          (p.current_ai_evaluation?.total_score ?? 0);
    rows.sort((a, b) => rank(b) - rank(a) || b.id - a.id);
    if (mode === "recommend") {
      const ai = await recommend({
        interested_sectors: investor.interested_sectors,
        preferred_stages: investor.preferred_stages,
        candidates: rows
          .slice(0, 1000)
          .map((p) => ({ startup_id: p.id, sector: p.sector, stage: p.stage })),
      });
      if (ai) {
        const order = new Map(ai.startup_ids.map((id, k) => [id, k]));
        rows.sort(
          (a, b) =>
            (order.get(a.id) ?? Infinity) - (order.get(b.id) ?? Infinity),
        );
      }
    }
    return paged(
      rows
        .slice(paging(f).skip, paging(f).skip + f.limit)
        .map((p) => card(p, access)),
      rows.length,
      f,
    );
  }
  const order: Prisma.FounderOrderByWithRelationInput =
    f.sort === "score_desc"
      ? { current_ai_evaluation: { total_score: "desc" } }
      : f.sort.startsWith("ask_")
        ? { ask_amount: f.sort === "ask_asc" ? "asc" : "desc" }
        : { created_at: "desc" };
  const [rows, total] = await db.$transaction([
    db.founder.findMany({
      where,
      select: cardSelect,
      orderBy: [order, { id: "desc" }],
      ...paging(f),
    }),
    db.founder.count({ where }),
  ]);
  return paged(
    rows.map((p) => card(p, access)),
    total,
    f,
  );
}
