import type { Plan } from "@prisma/client";
import { createHmac, timingSafeEqual } from "node:crypto";
import { db, sqlTable } from "../../lib/db.js";
import { fail } from "../../lib/http.js";
import { notify, emailNotice } from "../notifications/service.js";
import { active } from "../startups/accessPolicy.js";
export function signature(
  secret: string | undefined,
  body: Buffer | string,
  provided: string | undefined,
) {
  if (
    !secret ||
    !provided ||
    !/^[a-f0-9]{64}$/i.test(provided) ||
    !timingSafeEqual(
      createHmac("sha256", secret).update(body).digest(),
      Buffer.from(provided, "hex"),
    )
  )
    fail(400, "INVALID_SIGNATURE", "Payment signature is invalid");
}
const expiry = (start: Date, plan: Plan) => {
  const end = new Date(start),
    day = end.getUTCDate();
  end.setUTCDate(1);
  end.setUTCMonth(end.getUTCMonth() + (plan === "annual" ? 12 : 1));
  const last = new Date(
    Date.UTC(end.getUTCFullYear(), end.getUTCMonth() + 1, 0),
  ).getUTCDate();
  end.setUTCDate(Math.min(day, last));
  return end;
};
export async function settle(
  order: string,
  paymentId: string,
  options: {
    owner?: number;
    amount?: number;
    currency?: string;
    event?: string;
    failed?: boolean;
  },
) {
  const msg = "Your payment was received and Premium access is active.";
  const result = await db.$transaction(async (tx) => {
    const original = await tx.payment.findUnique({
      where: { gateway_order_id: order },
      include: { subscription: true },
    });
    if (!original) fail(404, "ORDER_NOT_FOUND", "Unknown order");
    const investorId = original.subscription.investor_id;
    await tx.$queryRaw`SELECT id FROM ${sqlTable("investor_profiles")} WHERE id=${investorId} FOR UPDATE`;
    const p = await tx.payment.findUniqueOrThrow({
      where: { id: original.id },
      include: { subscription: { include: { investor: true } } },
    });
    if (
      options.owner !== undefined &&
      options.owner !== p.subscription.investor.user_id
    )
      fail(403, "FORBIDDEN", "Order unavailable");
    if (
      (options.amount !== undefined && options.amount !== p.amount) ||
      (options.currency !== undefined && options.currency !== p.currency)
    )
      fail(400, "AMOUNT_MISMATCH", "Gateway payment differs from order");
    if (p.status === "paid") {
      if (!options.failed && p.gateway_payment_id !== paymentId)
        fail(409, "PAYMENT_CONFLICT", "Order already paid");
      return null;
    }
    if (options.failed) {
      if (p.status !== "failed") {
        await tx.payment.update({
          where: { id: p.id },
          data: { status: "failed" },
        });
        await tx.audit.create({
          data: {
            action: "payment_failed",
            entity: "payment",
            entity_id: p.id,
            metadata: { event: options.event ?? "verify" },
          },
        });
      }
      return null;
    }
    const now = new Date(),
      last = await tx.subscription.findFirst({
        where: { investor_id: investorId, ...active(now) },
        orderBy: { end_date: "desc" },
      });
    const end = expiry(last?.end_date ?? now, p.subscription.plan);
    await tx.payment.update({
      where: { id: p.id },
      data: {
        status: "paid",
        gateway_payment_id: paymentId,
        gateway_reference: paymentId,
        raw_payload: { order, paymentId, event: options.event ?? "verify" },
      },
    });
    if (last)
      await tx.subscription.updateMany({
        where: { investor_id: investorId, status: "active" },
        data: { status: "cancelled" },
      });
    await tx.subscription.update({
      where: { id: p.subscription_id },
      data: { status: "active", start_date: now, end_date: end },
    });
    const uid = p.subscription.investor.user_id;
    await notify(tx, uid, "payment_success", msg);
    await tx.audit.create({
      data: {
        actor_user_id: uid,
        action: "payment_activated",
        entity: "payment",
        entity_id: p.id,
        metadata: { amount: p.amount, currency: p.currency },
      },
    });
    return uid;
  });
  if (result) await emailNotice(result, "payment_success", msg);
}
export async function expireSubscriptions(now = new Date()) {
  const due = await db.subscription.findMany({
    where: {
      status: "active",
      end_date: { lte: new Date(now.getTime() + 3 * 86400000) },
    },
    include: { investor: { select: { user_id: true } } },
  });
  for (const sub of due) {
    const expired = sub.end_date! <= now,
      type = expired ? "subscription_expired" : "subscription_expiring",
      message = expired
        ? "Your Premium subscription has expired."
        : "Your Premium subscription expires within three days.";
    const changed = await db.$transaction(async (tx) => {
      const r = await tx.subscription.updateMany({
        where: {
          id: sub.id,
          status: "active",
          ...(expired ? {} : { reminder_sent_at: null }),
        },
        data: expired
          ? { status: "expired", auto_expired_at: now }
          : { reminder_sent_at: now },
      });
      if (!r.count) return false;
      await notify(tx, sub.investor.user_id, type, message);
      await tx.audit.create({
        data: { action: type, entity: "subscription", entity_id: sub.id },
      });
      return true;
    });
    if (changed) await emailNotice(sub.investor.user_id, type, message);
  }
}
