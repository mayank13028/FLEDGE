import { Router } from "express";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { db, sqlTable } from "../../lib/db.js";
import {
  id,
  clean,
  pageFields,
  paging,
  paged,
  fail,
  route,
  subject,
} from "../../lib/http.js";
import { notify, emailNotice } from "../notifications/service.js";
import { settings, settingsSchema } from "../ai/scoring.js";
import { category, active } from "../startups/accessPolicy.js";
import { cardSelect, categoryFilter } from "../startups/discovery.js";
import { missingRequired } from "../founder/profile.js";
import { ownProfile, evaluationDto } from "../founder/routes.js";
export const admin = Router(),
  reports = Router();
const page = z.object(pageFields).strict(),
  status = z.enum(["draft", "under_review", "live", "needs_improvement"]);
const audit = (
  tx: Prisma.TransactionClient,
  uid: number,
  action: string,
  entity: string,
  entity_id: number,
  metadata?: Prisma.InputJsonObject,
) =>
  tx.audit.create({
    data: { actor_user_id: uid, action, entity, entity_id, metadata },
  });
const investorFields = {
  id: true,
  organisation_name: true,
  org_type: true,
  verification_status: true,
  proof_url: true,
  user_id: true,
  contact_person: true,
  interested_sectors: true,
  preferred_stages: true,
} as const;
admin.get(
  ["/investors", "/investors/pending"],
  route(async (req, res) => {
    const p = page
        .extend({
          status: z.enum(["pending", "approved", "rejected"]).optional(),
        })
        .parse(req.query),
      where = {
        verification_status: req.path.endsWith("/pending")
          ? ("pending" as const)
          : p.status,
      };
    const [rows, n] = await db.$transaction([
      db.investor.findMany({
        where,
        ...paging(p),
        orderBy: { id: "desc" },
        select: investorFields,
      }),
      db.investor.count({ where }),
    ]);
    res.json(paged(rows, n, p));
  }),
);
for (const [action, state] of [
  ["approve", "approved"],
  ["reject", "rejected"],
] as const)
  admin.post(
    "/investors/:id/" + action,
    route(async (req, res) => {
      const key = id.parse(req.params.id),
        uid = subject(res).id,
        type = state === "approved" ? "investor_verified" : "investor_rejected";
      const reason =
        state === "rejected"
          ? z
              .object({ reason: clean(500).optional() })
              .strict()
              .parse(req.body ?? {}).reason
          : undefined;
      const message =
        state === "rejected" && reason
          ? `Your organisation verification has been rejected. Reason: ${reason}`
          : "Your organisation verification has been " + state + ".";
      const row = await db.$transaction(async (tx) => {
        const i = await tx.investor.findUnique({ where: { id: key } });
        if (!i) fail(404, "NOT_FOUND", "Investor unavailable");
        if (state === "approved" && !i.proof_url)
          fail(422, "MISSING_PROOF", "Organisation proof is required");
        const updated = await tx.investor.update({
          where: { id: key },
          data: { verification_status: state },
          select: investorFields,
        });
        await notify(tx, i.user_id, type, message);
        await audit(tx, uid, action, "investor", key, reason ? { reason } : undefined);
        return updated;
      });
      await emailNotice(row.user_id, type, message);
      res.json(row);
    }),
  );
admin.get(
  "/investors/:id",
  route(async (req, res) => {
    const key = id.parse(req.params.id);
    const investor = await db.investor.findUnique({
      where: { id: key },
      select: {
        ...investorFields,
        user: { select: { name: true, email: true, phone: true, is_verified: true, is_active: true, created_at: true } },
      },
    });
    if (!investor) fail(404, "NOT_FOUND", "Investor unavailable");
    res.json(investor);
  }),
);
admin.get(
  "/users/:id",
  route(async (req, res) => {
    const key = id.parse(req.params.id);
    const user = await db.user.findUnique({
      where: { id: key },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        role: true,
        is_verified: true,
        is_active: true,
        created_at: true,
        last_login_at: true,
        founder_user_id: { select: { id: true, company_name: true, status: true, completion_pct: true } },
        investor_user_id: { select: { id: true, organisation_name: true, org_type: true, verification_status: true } },
      },
    });
    if (!user) fail(404, "NOT_FOUND", "User unavailable");
    res.json(user);
  }),
);
admin.get(
  ["/startups", "/startups/flagged"],
  route(async (req, res) => {
    const p = page
      .extend({
        status: status.optional(),
        category: z.enum(["normal", "premium"]).optional(),
        flagged: z.enum(["true", "false"]).optional(),
      })
      .parse(req.query);
    const where: Prisma.FounderWhereInput = {
      status: p.status,
      is_flagged: req.path.endsWith("/flagged")
        ? true
        : p.flagged === undefined
          ? undefined
          : p.flagged === "true",
      ...(p.category ? categoryFilter(p.category) : {}),
    };
    const [rows, n] = await db.$transaction([
      db.founder.findMany({
        where,
        select: { ...cardSelect, status: true, is_flagged: true },
        orderBy: { id: "desc" },
        ...paging(p),
      }),
      db.founder.count({ where }),
    ]);
    res.json(
      paged(
        rows.map((r) => ({
          id: r.id,
          company_name: r.company_name,
          logo_url: r.logo_url,
          status: r.status,
          is_flagged: r.is_flagged,
          category: category(r),
        })),
        n,
        p,
      ),
    );
  }),
);
admin.get(
  "/startups/:id",
  route(async (req, res) => {
    const p = await db.founder.findUnique({
      where: { id: id.parse(req.params.id) },
      select: {
        user_id: true,
        evaluation_startup_id: { orderBy: { id: "desc" } },
      },
    });
    if (!p) fail(404, "NOT_FOUND", "Startup unavailable");
    res.json({
      ...(await ownProfile(p.user_id)),
      ai_history: p.evaluation_startup_id.map(evaluationDto),
    });
  }),
);
admin.post(
  "/startups/:id/category",
  route(async (req, res) => {
    const key = id.parse(req.params.id),
      data = z
        .object({ category: z.enum(["normal", "premium"]), reason: clean(500) })
        .strict()
        .parse(req.body),
      uid = subject(res).id;
    await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT id FROM ${sqlTable("founder_profiles")} WHERE id=${key} FOR UPDATE`;
      const p = await tx.founder.findUnique({
        where: { id: key },
        include: { current_ai_evaluation: true },
      });
      if (!p) fail(404, "NOT_FOUND", "Startup unavailable");
      await tx.founder.update({
        where: { id: key },
        data: { category_override: data.category },
      });
      await tx.override.create({
        data: {
          startup_id: key,
          admin_id: uid,
          old_category: category(p),
          new_category: data.category,
          reason: data.reason,
        },
      });
      await audit(tx, uid, "category_override", "startup", key, data);
    });
    res.json({ id: key, category: data.category });
  }),
);
for (const action of ["flag", "unflag", "re-evaluate"] as const)
  admin.post(
    "/startups/:id/" + action,
    route(async (req, res) => {
      const key = id.parse(req.params.id),
        uid = subject(res).id;
      await db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM ${sqlTable("founder_profiles")} WHERE id=${key} FOR UPDATE`;
        const p = await tx.founder.findUnique({ where: { id: key } });
        if (!p) fail(404, "NOT_FOUND", "Startup unavailable");
        if (action === "re-evaluate") {
          const holdings = await tx.holding.findMany({
            where: { startup_id: key },
          });
          const requiredMissing = missingRequired({
            ...p,
            shareholding: holdings,
          });
          if (requiredMissing.length)
            fail(
              422,
              "INCOMPLETE_PROFILE",
              "Complete the required fields",
              requiredMissing,
            );
          if (
            await tx.job.count({
              where: { startup_id: key, status: { in: ["running", "queued"] } },
            })
          )
            return;
          await tx.founder.update({
            where: { id: key },
            data: { status: "under_review" },
          });
          await tx.job.create({ data: { startup_id: key } });
        } else
          await tx.founder.update({
            where: { id: key },
            data: { is_flagged: action === "flag" },
          });
        await audit(tx, uid, action, "startup", key);
      });
      res.status(action === "re-evaluate" ? 202 : 200).json({ success: true });
    }),
  );
for (const [action, is_active] of [
  ["activate", true],
  ["deactivate", false],
] as const)
  admin.post(
    "/users/:id/" + action,
    route(async (req, res) => {
      const key = id.parse(req.params.id),
        uid = subject(res).id;
      if (key === uid && !is_active)
        fail(409, "SELF_DEACTIVATION", "Cannot deactivate your own session");
      await db.$transaction(async (tx) => {
        const r = await tx.user.updateMany({
          where: { id: key },
          data: { is_active },
        });
        if (!r.count) fail(404, "NOT_FOUND", "User unavailable");
        if (!is_active)
          await tx.refresh.updateMany({
            where: { user_id: key, revoked_at: null },
            data: { revoked_at: new Date() },
          });
        await audit(tx, uid, action, "user", key);
      });
      res.json({ id: key, is_active });
    }),
  );
admin.get(
  "/stats",
  route(async (_req, res) => {
    const [founders, investors, active_subscriptions, connections] =
      await db.$transaction([
        db.user.count({ where: { role: "founder" } }),
        db.user.count({ where: { role: "investor" } }),
        db.subscription.count({ where: active() }),
        db.connection.count(),
      ]);
    res.json({ founders, investors, active_subscriptions, connections });
  }),
);
admin.get(
  "/settings",
  route(async (_req, res) => res.json(await settings())),
);
admin.put(
  "/settings",
  route(async (req, res) => {
    const partial = settingsSchema.partial().strict().parse(req.body);
    const result = await db.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(-1337)::text`;
      const current = await tx.setting.findUnique({
        where: { key: "platform" },
      });
      const cfg = settingsSchema.parse({
        ...((current?.value as object) ?? (await settings())),
        ...partial,
      });
      await tx.setting.upsert({
        where: { key: "platform" },
        create: { key: "platform", value: cfg },
        update: { value: cfg },
      });
      await audit(tx, subject(res).id, "settings_updated", "settings", 0);
      return cfg;
    });
    res.json(result);
  }),
);
reports.post(
  "/",
  route(async (req, res) => {
    const data = z
      .object({
        target_user_id: id.optional(),
        target_startup_id: id.optional(),
        reason: clean(1000),
      })
      .strict()
      .refine(
        (v) => Boolean(v.target_user_id) !== Boolean(v.target_startup_id),
        "Choose one target",
      )
      .parse(req.body);
    const row = await db.report.create({
      data: { ...data, reporter_user_id: subject(res).id },
      select: { id: true, status: true },
    });
    res.status(201).json(row);
  }),
);
reports.get(
  "/mine",
  route(async (req, res) => {
    const p = z.object(pageFields).strict().parse(req.query);
    const uid = subject(res).id;
    const where = { reporter_user_id: uid };
    const [rows, total] = await db.$transaction([
      db.report.findMany({
        where,
        ...paging(p),
        orderBy: { id: "desc" },
        select: {
          id: true,
          target_user_id: true,
          target_startup_id: true,
          reason: true,
          status: true,
          created_at: true,
        },
      }),
      db.report.count({ where }),
    ]);
    res.json(paged(rows, total, p));
  }),
);
admin.post(
  "/reports/:id/resolve",
  route(async (req, res) => {
    const key = id.parse(req.params.id),
      b = z
        .object({ status: z.enum(["reviewed", "actioned", "dismissed"]) })
        .strict()
        .parse(req.body);
    await db.$transaction(async (tx) => {
      const r = await tx.report.updateMany({ where: { id: key }, data: b });
      if (!r.count) fail(404, "NOT_FOUND", "Report unavailable");
      await audit(tx, subject(res).id, "resolve", "report", key, b);
    });
    res.json({ id: key, ...b });
  }),
);
admin.get(
  "/users",
  route(async (req, res) => {
    const p = page.parse(req.query);
    const [rows, total] = await db.$transaction([
      db.user.findMany({
        ...paging(p),
        orderBy: { id: "desc" },
        select: {
          id: true,
          name: true,
          role: true,
          is_verified: true,
          is_active: true,
          created_at: true,
        },
      }),
      db.user.count(),
    ]);
    res.json(paged(rows, total, p));
  }),
);
admin.get(
  "/subscriptions",
  route(async (req, res) => {
    const p = page.parse(req.query);
    const [rows, total] = await db.$transaction([
      db.subscription.findMany({
        ...paging(p),
        orderBy: { id: "desc" },
        select: {
          id: true,
          investor_id: true,
          plan: true,
          start_date: true,
          end_date: true,
          status: true,
          renewal_cancelled: true,
        },
      }),
      db.subscription.count(),
    ]);
    res.json(paged(rows, total, p));
  }),
);
admin.get(
  "/payments",
  route(async (req, res) => {
    const p = page.parse(req.query);
    const [rows, total] = await db.$transaction([
      db.payment.findMany({
        ...paging(p),
        orderBy: { id: "desc" },
        select: {
          id: true,
          subscription_id: true,
          amount: true,
          currency: true,
          status: true,
          gateway_order_id: true,
          gateway_payment_id: true,
          created_at: true,
        },
      }),
      db.payment.count(),
    ]);
    res.json(paged(rows, total, p));
  }),
);
admin.get(
  "/reports",
  route(async (req, res) => {
    const p = page.parse(req.query);
    const [rows, total] = await db.$transaction([
      db.report.findMany({
        ...paging(p),
        orderBy: { id: "desc" },
        select: {
          id: true,
          reporter_user_id: true,
          target_user_id: true,
          target_startup_id: true,
          reason: true,
          status: true,
          created_at: true,
        },
      }),
      db.report.count(),
    ]);
    res.json(paged(rows, total, p));
  }),
);
admin.get(
  "/audit-logs",
  route(async (req, res) => {
    const p = page.parse(req.query);
    const [rows, total] = await db.$transaction([
      db.audit.findMany({
        ...paging(p),
        orderBy: { id: "desc" },
        select: {
          id: true,
          actor_user_id: true,
          action: true,
          entity: true,
          entity_id: true,
          metadata: true,
          created_at: true,
        },
      }),
      db.audit.count(),
    ]);
    res.json(paged(rows, total, p));
  }),
);
