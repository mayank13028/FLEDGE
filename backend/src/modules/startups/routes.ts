import { Router } from "express";
import { db, sqlTable } from "../../lib/db.js";
import { route, subject, id, fail } from "../../lib/http.js";
import {
  accessible,
  live,
  category,
  verifiedInvestor,
} from "./accessPolicy.js";
import { card, cardSelect, discover, filters } from "./discovery.js";
import { ownProfile } from "../founder/routes.js";
export const startups = Router();
export const preview = route(async (_req, res) => {
  const rows = await db.founder.findMany({
    where: live,
    select: cardSelect,
    take: 6,
    orderBy: { id: "desc" },
  });
  res.json({ data: rows.map((r) => card(r, false, true)) });
});
startups.get(
  "/",
  route(async (req, res) =>
    res.json(await discover(subject(res).id, filters.parse(req.query))),
  ),
);
startups.get(
  "/:id",
  route(async (req, res) => {
    const result = await db.$transaction(async (tx) => {
      const uid = subject(res).id,
        startupId = id.parse(req.params.id);
      await tx.$queryRaw`SELECT id FROM ${sqlTable("founder_profiles")} WHERE id=${startupId} FOR UPDATE`;
      const { startup: p, investor } = await accessible(uid, startupId, tx);
      await tx.$queryRaw`SELECT pg_advisory_xact_lock(${p.id}::int,${investor.id}::int)::text`;
      if (
        !(await tx.view.count({
          where: {
            startup_id: p.id,
            investor_id: investor.id,
            viewed_at: { gt: new Date(Date.now() - 86400000) },
          },
        }))
      ) {
        await tx.view.create({
          data: { startup_id: p.id, investor_id: investor.id },
        });
        await tx.founder.update({
          where: { id: p.id },
          data: { views_count: { increment: 1 } },
        });
      }
      const connection = await tx.connection.findFirst({
        where: {
          investor_id: investor.id,
          startup_id: p.id,
          interest: { status: "accepted" },
        },
        select: {
          startup: {
            select: {
              user: { select: { name: true, email: true, phone: true } },
            },
          },
        },
      });
      return {
        ...(await ownProfile(p.user_id, tx)),
        category: category(p),
        is_saved: !!(await tx.saved.count({ where: { investor_id: investor.id, startup_id: p.id } })),
        interest_status: (await tx.interest.findFirst({
          where: { investor_id: investor.id, startup_id: p.id },
          orderBy: { id: "desc" },
          select: { status: true },
        }))?.status ?? null,
        ...(connection ? { contact: connection.startup.user } : {}),
      };
    });
    res.json(result);
  }),
);
startups.post(
  "/:id/save",
  route(async (req, res) => {
    const { investor, startup } = await accessible(
      subject(res).id,
      id.parse(req.params.id),
    );
    const pair = { investor_id: investor.id, startup_id: startup.id };
    await db.saved.upsert({
      where: { investor_id_startup_id: pair },
      create: pair,
      update: {},
    });
    res.json({ saved: true });
  }),
);
startups.delete(
  "/:id/save",
  route(async (req, res) => {
    const i = await verifiedInvestor(subject(res).id);
    await db.saved.deleteMany({
      where: { investor_id: i.id, startup_id: id.parse(req.params.id) },
    });
    res.json({ saved: false });
  }),
);
startups.delete(
  "/:id/interest",
  route(async (req, res) => {
    const i = await verifiedInvestor(subject(res).id);
    const startupId = id.parse(req.params.id);
    const deleted = await db.interest.deleteMany({
      where: { investor_id: i.id, startup_id: startupId, status: "pending" },
    });
    if (!deleted.count) fail(404, "NOT_FOUND", "No pending interest to withdraw");
    res.json({ withdrawn: true });
  }),
);
