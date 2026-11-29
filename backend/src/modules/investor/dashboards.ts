import { withCompany } from "../startups/companyIdentity.js";
import { db } from "../../lib/db.js";
import { route, subject } from "../../lib/http.js";
import { ownProfile } from "../founder/routes.js";
import { filters, discover } from "../startups/discovery.js";
import { connections } from "../interests/routes.js";
import { subStatus } from "../payments/routes.js";
import { noticeFields } from "../notifications/routes.js";
export const founderDashboard = route(async (_req, res) => {
  const uid = subject(res).id,
    p = await db.founder.findUnique({ where: { user_id: uid } });
  const [profile, groups, viewers, notifications] = await Promise.all([
    p ? ownProfile(uid) : null,
    db.interest.groupBy({
      by: ["status"],
      where: { startup: { user_id: uid } },
      _count: true,
    }),
    db.view.findMany({
      where: { startup: { user_id: uid } },
      distinct: ["investor_id"],
      select: { investor_id: true },
    }),
    db.notification.findMany({
      where: { user_id: uid },
      select: noticeFields,
      orderBy: { id: "desc" },
      take: 5,
    }),
  ]);
  const count = (s: string) => groups.find((g) => g.status === s)?._count ?? 0;
  res.json({
    company_name: p?.company_name ?? null,
    logo_url: p?.logo_url ?? null,
    completion_pct: profile?.completion_pct ?? 0,
    status: profile?.status ?? "draft",
    ai_evaluation: profile?.ai_evaluation
      ? {
          ...profile.ai_evaluation,
          category: profile.category_override ?? profile.ai_evaluation.category,
        }
      : null,
    views_count: p?.views_count ?? 0,
    unique_investors_viewed: viewers.length,
    interests_pending: count("pending"),
    interests_accepted: count("accepted"),
    interests_declined: count("declined"),
    recent_notifications: notifications,
  });
});
export const investorDashboard = route(async (_req, res) => {
  const uid = subject(res).id,
    i = await db.investor.findUnique({ where: { user_id: uid } }),
    allowed = i?.verification_status === "approved",
    q = filters.parse({ limit: 5 });
  const preview = async (mode: "saved" | "recommend" | "recent") =>
    allowed ? discover(uid, q, mode) : { data: [], meta: { total: 0 } };
  const [subscription, saved, recent, recommend, connected, groups] =
    await Promise.all([
      subStatus(i?.id ?? 0),
      preview("saved"),
      preview("recent"),
      preview("recommend"),
      allowed
        ? connections(uid, "investor", q)
        : { data: [], meta: { total: 0 } },
      db.interest.groupBy({
        by: ["status"],
        where: { investor_id: i?.id ?? 0 },
        _count: true,
      }),
    ]);
  res.json({
    verification_status: i?.verification_status ?? "pending",
    subscription,
    counts: {
      saved: saved.meta.total,
      connections: connected.meta.total,
      recently_viewed: recent.meta.total,
    },
    recommendations: recommend.data,
    saved: saved.data,
    interests: allowed
      ? await withCompany(
          uid,
          await db.interest.findMany({
            where: { investor_id: i.id },
            orderBy: { id: "desc" },
            take: 5,
            select: { id: true, startup_id: true, status: true },
          }),
        )
      : [],
    interests_by_status: Object.fromEntries(
      ["pending", "accepted", "declined"].map((s) => [
        s,
        groups.find((g) => g.status === s)?._count ?? 0,
      ]),
    ),
    connections: connected.data,
    recently_viewed: recent.data,
  });
});
