import { Router } from "express";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { db } from "../../lib/db.js";
import { env } from "../../config/env.js";
import { fail, route, subject, pageFields, paging, paged } from "../../lib/http.js";
import { settings } from "../ai/scoring.js";
import { settle, signature } from "./service.js";
import { verifiedInvestor, active } from "../startups/accessPolicy.js";
const key = z.string().min(1).max(160);
export const subscriptions = Router(),
  payments = Router();
export const plans = route(async (_req, res) => {
  const c = await settings();
  res.json({
    data: [
      {
        plan: "free",
        amount: 0,
        currency: "INR",
        features: ["Normal startups"],
      },
      ...(["monthly", "annual"] as const).map((plan) => ({
        plan,
        amount:
          100 *
          c[plan === "monthly" ? "monthly_price_inr" : "annual_price_inr"],
        currency: "INR",
        features: ["Normal and Premium startups", "Express interest"],
      })),
    ],
  });
});
async function gateway(path: string, body?: object) {
  const result = await fetch("https://api.razorpay.com/v1/" + path, {
    method: body ? "POST" : "GET",
    headers: {
      "Content-Type": "application/json",
      Authorization:
        "Basic " +
        Buffer.from(
          env.RAZORPAY_KEY_ID + ":" + env.RAZORPAY_KEY_SECRET,
        ).toString("base64"),
    },
    body: body && JSON.stringify(body),
    signal: AbortSignal.timeout(15000),
  });
  if (!result.ok)
    fail(502, "GATEWAY_UNAVAILABLE", "Payment provider unavailable");
  return result.json();
}
subscriptions.post(
  "/checkout",
  route(async (req, res) => {
    const { plan } = z
      .object({ plan: z.enum(["monthly", "annual"]) })
      .strict()
      .parse(req.body);
    const i = await verifiedInvestor(subject(res).id),
      c = await settings(),
      amount =
        c[plan === "monthly" ? "monthly_price_inr" : "annual_price_inr"] * 100;
    const order_id = env.PAYMENT_MOCK
      ? "mock_" + randomUUID()
      : z
          .object({
            id: key,
            amount: z.literal(amount),
            currency: z.literal("INR"),
          })
          .parse(
            await gateway("orders", {
              amount,
              currency: "INR",
              receipt: randomUUID(),
            }),
          ).id;
    await db.$transaction(async (tx) => {
      const sub = await tx.subscription.create({
        data: { investor_id: i.id, plan, payment_order_id: order_id },
      });
      const p = await tx.payment.create({
        data: {
          subscription_id: sub.id,
          amount,
          currency: "INR",
          gateway_order_id: order_id,
        },
      });
      await tx.audit.create({
        data: {
          actor_user_id: i.user_id,
          action: "checkout",
          entity: "payment",
          entity_id: p.id,
        },
      });
    });
    res
      .status(201)
      .json({
        order_id,
        key_id: env.PAYMENT_MOCK ? "mock" : env.RAZORPAY_KEY_ID,
        amount,
        currency: "INR",
      });
  }),
);
export async function subStatus(investor_id: number) {
  const sub =
    (await db.subscription.findFirst({
      where: { investor_id, ...active() },
      orderBy: { end_date: "desc" },
    })) ??
    (await db.subscription.findFirst({
      where: { investor_id, status: { not: "pending" } },
      orderBy: { id: "desc" },
    }));
  const is_active = Boolean(
    sub?.status === "active" &&
    sub.end_date &&
    sub.end_date > new Date() &&
    sub.start_date &&
    sub.start_date <= new Date(),
  );
  return {
    plan: sub?.plan ?? "free",
    end_date: sub?.end_date ?? null,
    days_left: is_active
      ? Math.ceil((sub!.end_date!.getTime() - Date.now()) / 86400000)
      : 0,
    is_active,
    renewal_cancelled: sub?.renewal_cancelled ?? false,
  };
}
subscriptions.get(
  "/me",
  route(async (_req, res) => {
    const i = await db.investor.findUnique({
      where: { user_id: subject(res).id },
    });
    res.json(await subStatus(i?.id ?? 0));
  }),
);
subscriptions.get(
  "/history",
  route(async (req, res) => {
    const p = z.object(pageFields).strict().parse(req.query);
    const uid = subject(res).id;
    const investor = await db.investor.findUnique({ where: { user_id: uid } });
    if (!investor) return res.json(paged([], 0, p));
    const where = { subscription: { investor_id: investor.id } };
    const [rows, total] = await db.$transaction([
      db.payment.findMany({
        where,
        ...paging(p),
        orderBy: { id: "desc" },
        select: {
          id: true,
          amount: true,
          currency: true,
          status: true,
          gateway_order_id: true,
          gateway_payment_id: true,
          created_at: true,
          subscription: { select: { plan: true, start_date: true, end_date: true } },
        },
      }),
      db.payment.count({ where }),
    ]);
    res.json(paged(rows, total, p));
  }),
);
subscriptions.post(
  "/cancel",
  route(async (_req, res) => {
    const i = await verifiedInvestor(subject(res).id);
    await db.$transaction(async (tx) => {
      const r = await tx.subscription.updateMany({
        where: { investor_id: i.id, ...active(), renewal_cancelled: false },
        data: { renewal_cancelled: true },
      });
      if (r.count)
        await tx.audit.create({
          data: {
            actor_user_id: i.user_id,
            action: "renewal_cancelled",
            entity: "investor",
            entity_id: i.id,
          },
        });
    });
    res.json(await subStatus(i.id));
  }),
);
if (env.PAYMENT_MOCK)
  payments.post(
    "/mock-confirm",
    route(async (req, res) => {
      const { order_id } = z
        .object({ order_id: key.startsWith("mock_") })
        .strict()
        .parse(req.body);
      await settle(order_id, "pay_" + order_id, { owner: subject(res).id });
      res.json({ success: true });
    }),
  );
payments.post(
  "/verify",
  route(async (req, res) => {
    const b = z
      .object({
        razorpay_order_id: key,
        razorpay_payment_id: key,
        razorpay_signature: key,
      })
      .strict()
      .parse(req.body);
    const p = await db.payment.findFirst({
      where: {
        gateway_order_id: b.razorpay_order_id,
        subscription: { investor: { user_id: subject(res).id } },
      },
    });
    if (!p) fail(404, "ORDER_NOT_FOUND", "Order unavailable");
    signature(
      env.RAZORPAY_KEY_SECRET,
      p.gateway_order_id + "|" + b.razorpay_payment_id,
      b.razorpay_signature,
    );
    if (!env.PAYMENT_MOCK) {
      const entity = z
        .object({
          status: z.literal("captured"),
          order_id: z.literal(p.gateway_order_id),
          amount: z.literal(p.amount),
          currency: z.literal("INR"),
        })
        .safeParse(
          await gateway(
            "payments/" + encodeURIComponent(b.razorpay_payment_id),
          ),
        );
      if (!entity.success)
        fail(409, "PAYMENT_PENDING", "Payment capture pending");
    }
    await settle(p.gateway_order_id, b.razorpay_payment_id, {
      owner: subject(res).id,
    });
    res.json({ success: true });
  }),
);
export const webhook = route(async (req, res) => {
  if (!Buffer.isBuffer(req.body))
    fail(400, "INVALID_EVENT", "Expected JSON webhook");
  signature(
    env.RAZORPAY_WEBHOOK_SECRET,
    req.body,
    req.get("X-Razorpay-Signature"),
  );
  let raw: unknown;
  try {
    raw = JSON.parse(req.body.toString("utf8"));
  } catch {
    fail(400, "INVALID_EVENT", "Invalid JSON");
  }
  const event = z
    .object({ event: z.string(), payload: z.unknown() })
    .parse(raw);
  if (
    ["order.paid", "payment.captured", "payment.failed"].includes(event.event)
  ) {
    const {
      payment: { entity: p },
    } = z
      .object({
        payment: z.object({
          entity: z.object({
            id: key,
            order_id: key,
            amount: z.number().int(),
            currency: z.string(),
            status: z.enum(["captured", "failed"]),
          }),
        }),
      })
      .parse(event.payload);
    if ((event.event === "payment.failed") !== (p.status === "failed"))
      fail(400, "INVALID_EVENT", "Payment state differs from event");
    await settle(p.order_id, p.id, {
      amount: p.amount,
      currency: p.currency,
      event: req.get("x-razorpay-event-id") ?? event.event,
      failed: p.status === "failed",
    });
  }
  res.json({ received: true });
});
