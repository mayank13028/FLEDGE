import { withCompany } from "../startups/companyIdentity.js";
import { Router } from "express";
import { findPhoneNumbersInText } from "libphonenumber-js/max";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import { db, sqlTable } from "../../lib/db.js";
import {
  fail,
  id,
  route,
  subject,
  paged,
  pageFields,
  paging,
} from "../../lib/http.js";
import { accessible, verifiedInvestor } from "../startups/accessPolicy.js";
import { notify, emailNotice } from "../notifications/service.js";
export const founderInterests = Router(),
  investorInterests = Router(),
  startupInterest = Router();
const interestFields = {
  id: true,
  startup_id: true,
  status: true,
  message: true,
  created_at: true,
  responded_at: true,
} as const;
const contact = { name: true, email: true, phone: true } as const;
function redactContacts(message: string, replacement: string) {
  let text = message.replace(
    /[\p{L}\p{N}_+%-]+(?:\.[\p{L}\p{N}_+%-]+)*@(?:[\p{L}\p{N}](?:[\p{L}\p{N}-]*[\p{L}\p{N}])?\.)+[\p{L}]{2,}/gu,
    replacement,
  );
  // International numbers carry their country code. Also recognize domestic IN and US formats.
  for (const country of ["IN", "US"] as const) {
    for (const match of findPhoneNumbersInText(text, country).reverse()) {
      text =
        text.slice(0, match.startsAt) + replacement + text.slice(match.endsAt);
    }
  }
  return text;
}
const interestMessage = z
  .string()
  .max(500)
  .transform((text) => {
    const redacted = redactContacts(text, "[contact hidden]");
    // A short address can expand into a longer marker. Preserve all non-contact text.
    return redacted.length <= 500 ? redacted : redactContacts(text, "");
  });
startupInterest.post(
  "/:id/interest",
  rateLimit({
    windowMs: 60000,
    limit: 15,
    message: {
      error: {
        code: "RATE_LIMIT",
        message: "Interest limit reached",
        details: [],
      },
    },
  }),
  route(async (req, res) => {
    const { message } = z
      .object({ message: interestMessage.optional() })
      .strict()
      .parse(req.body ?? {});
    const { startup, investor } = await accessible(
      subject(res).id,
      id.parse(req.params.id),
    );
    if (startup.user_id === investor.user_id)
      fail(403, "FORBIDDEN", "Cannot express interest in your startup");
    const summary = "A verified investor expressed interest in your startup.";
    const note = message ? summary + "\n" + message : summary;
    const interest = await db.$transaction(async (tx) => {
      const row = await tx.interest.create({
        data: { investor_id: investor.id, startup_id: startup.id, message },
        select: interestFields,
      });
      await notify(tx, startup.user_id, "interest_received", note, {
        interest_id: row.id,
      });
      return row;
    });
    await emailNotice(startup.user_id, "interest_received", note);
    res.status(201).json(interest);
  }),
);
for (const [action, status] of [
  ["accept", "accepted"],
  ["decline", "declined"],
] as const) {
  founderInterests.post(
    "/interests/:id/" + action,
    route(async (req, res) => {
      const key = id.parse(req.params.id),
        uid = subject(res).id,
        note =
          status === "accepted"
            ? "Your interest was accepted. Contact details are available in Connections."
            : "The founder declined your interest request.";
      const { row, recipient } = await db.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT id FROM ${sqlTable("interests")} WHERE id=${key} FOR UPDATE`;
        const old = await tx.interest.findUnique({
          where: { id: key },
          include: {
            startup: { select: { user_id: true } },
            investor: { select: { user_id: true } },
          },
        });
        if (!old) fail(404, "NOT_FOUND", "Unknown interest");
        if (old.startup.user_id !== uid)
          fail(403, "FORBIDDEN", "Only the target founder may respond");
        if (old.status !== "pending" && old.status !== status)
          fail(409, "TERMINAL_INTEREST", "Interest already resolved");
        if (old.status === status)
          return { row: { id: key, status }, recipient: null };
        await tx.interest.update({
          where: { id: key },
          data: { status, responded_at: new Date() },
        });
        if (status === "accepted") {
          await tx.connection.create({
            data: {
              interest_id: key,
              investor_id: old.investor_id,
              startup_id: old.startup_id,
            },
          });
          await notify(
            tx,
            uid,
            "contact_shared",
            "Investor contact details are available in Connections.",
            { interest_id: key },
          );
        }
        await notify(tx, old.investor.user_id, "interest_" + status, note, {
          interest_id: key,
        });
        return { row: { id: key, status }, recipient: old.investor.user_id };
      });
      if (recipient) await emailNotice(recipient, "interest_" + status, note);
      res.json(row);
    }),
  );
}
export async function connections(
  uid: number,
  side: "founder" | "investor",
  p: { page: number; limit: number },
) {
  const where = {
    interest: { status: "accepted" as const },
    ...(side === "investor"
      ? { investor: { user_id: uid }, startup: { user: { is_active: true } } }
      : { startup: { user_id: uid }, investor: { user: { is_active: true } } }),
  };
  const [rows, total] = await db.$transaction([
    db.connection.findMany({
      where,
      ...paging(p),
      orderBy: { id: "desc" },
      select: {
        id: true,
        interest_id: true,
        startup_id: true,
        created_at: true,
        startup: { select: { user: { select: contact } } },
        investor: { select: { user: { select: contact } } },
      },
    }),
    db.connection.count({ where }),
  ]);
  return paged(
    await withCompany(
      uid,
      rows.map((r) => ({
        id: r.id,
        interest_id: r.interest_id,
        startup_id: r.startup_id,
        created_at: r.created_at,
        contact: side === "investor" ? r.startup.user : r.investor.user,
      })),
    ),
    total,
    p,
  );
}
for (const [router, side] of [
  [founderInterests, "founder"],
  [investorInterests, "investor"],
] as const) {
  router.get(
    "/connections",
    route(async (req, res) => {
      const uid = subject(res).id;
      if (side === "investor") await verifiedInvestor(uid);
      res.json(
        await connections(
          uid,
          side,
          z.object(pageFields).strict().parse(req.query),
        ),
      );
    }),
  );
  router.get(
    "/interests",
    route(async (req, res) => {
      const uid = subject(res).id,
        p = z.object(pageFields).strict().parse(req.query);
      if (side === "investor") await verifiedInvestor(uid);
      const where =
        side === "investor"
          ? { investor: { user_id: uid } }
          : { startup: { user_id: uid } };
      const [rows, total] = await db.$transaction([
        db.interest.findMany({
          where,
          ...paging(p),
          orderBy: { id: "desc" },
          select: {
            ...interestFields,
            ...(side === "founder"
              ? {
                  investor: {
                    select: { organisation_name: true, org_type: true },
                  },
                }
              : {}),
          },
        }),
        db.interest.count({ where }),
      ]);
      res.json(paged(await withCompany(uid, rows), total, p));
    }),
  );
}
