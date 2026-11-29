import { companyIdentities } from "../startups/companyIdentity.js";
import { Router } from "express";
import { z } from "zod";
import { db } from "../../lib/db.js";
import {
  id,
  route,
  subject,
  paged,
  pageFields,
  paging,
  fail,
} from "../../lib/http.js";
export const notifications = Router();
export const noticeFields = {
  id: true,
  type: true,
  message: true,
  meta: true,
  is_read: true,
  created_at: true,
} as const;
notifications.get(
  "/",
  route(async (req, res) => {
    const p = z
        .object({
          ...pageFields,
          unread_only: z.enum(["true", "false"]).optional(),
        })
        .strict()
        .parse(req.query),
      where = {
        user_id: subject(res).id,
        ...(p.unread_only === "true" ? { is_read: false } : {}),
      };
    const [rows, total] = await db.$transaction([
      db.notification.findMany({
        where,
        select: noticeFields,
        orderBy: { id: "desc" },
        ...paging(p),
      }),
      db.notification.count({ where }),
    ]);
    const interestId = (meta: (typeof rows)[number]["meta"]) =>
      meta &&
      typeof meta === "object" &&
      !Array.isArray(meta) &&
      typeof meta.interest_id === "number"
        ? meta.interest_id
        : 0;
    const ids = rows.map((row) => interestId(row.meta)).filter(Boolean);
    const interests = ids.length
      ? await db.interest.findMany({
          where: { id: { in: ids } },
          select: { id: true, startup_id: true },
        })
      : [];
    const startupIds = new Map(
      interests.map((row) => [row.id, row.startup_id]),
    );
    const companies = await companyIdentities(subject(res).id, [
      ...startupIds.values(),
    ]);
    res.json(
      paged(
        rows.map((row) => ({
          ...row,
          ...companies.get(startupIds.get(interestId(row.meta)) ?? 0),
        })),
        total,
        p,
      ),
    );
  }),
);
notifications.get(
  "/unread-count",
  route(async (_req, res) =>
    res.json({
      count: await db.notification.count({
        where: { user_id: subject(res).id, is_read: false },
      }),
    }),
  ),
);
notifications.post(
  "/read-all",
  route(async (_req, res) =>
    res.json(
      await db.notification.updateMany({
        where: { user_id: subject(res).id, is_read: false },
        data: { is_read: true },
      }),
    ),
  ),
);
notifications.post(
  "/:id/read",
  route(async (req, res) => {
    const changed = await db.notification.updateMany({
      where: { user_id: subject(res).id, id: id.parse(req.params.id) },
      data: { is_read: true },
    });
    if (!changed.count) fail(404, "NOT_FOUND", "Notification unavailable");
    res.json({ is_read: true });
  }),
);
