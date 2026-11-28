import { test, expect } from "vitest";
import { createHmac, randomBytes } from "node:crypto";
import request from "supertest";
import { app } from "../src/app.js";
import { env } from "../src/config/env.js";
import { db } from "../src/lib/db.js";
import { actor } from "./fixture.js";
import { expireSubscriptions } from "../src/modules/payments/service.js";
test("signed verify, raw webhook replay, renewal and expiry", async () => {
  const { token, investor } = await actor("investor", "approved");
  env.RAZORPAY_KEY_SECRET = randomBytes(32).toString("hex");
  env.RAZORPAY_WEBHOOK_SECRET = randomBytes(32).toString("hex");
  const checkout = async () =>
    (
      await request(app)
        .post("/subscriptions/checkout")
        .set("authorization", token)
        .send({ plan: "monthly" })
        .expect(201)
    ).body;
  const o = await checkout(),
    pid = "pay_" + o.order_id;
  const verify = {
    razorpay_order_id: o.order_id,
    razorpay_payment_id: pid,
    razorpay_signature: "wrong",
  };
  await request(app)
    .post("/payments/verify")
    .set("authorization", token)
    .send(verify)
    .expect(400);
  verify.razorpay_signature = createHmac("sha256", env.RAZORPAY_KEY_SECRET)
    .update(o.order_id + "|" + pid)
    .digest("hex");
  await request(app)
    .post("/payments/verify")
    .set("authorization", token)
    .send(verify)
    .expect(200);
  const raw = JSON.stringify({
    event: "payment.captured",
    payload: {
      payment: {
        entity: {
          id: pid,
          order_id: o.order_id,
          amount: o.amount,
          currency: "INR",
          status: "captured",
        },
      },
    },
  });
  const hook = (sig: string) =>
    request(app)
      .post("/payments/webhook")
      .type("json")
      .set("x-razorpay-signature", sig)
      .send(raw);
  await hook("wrong").expect(400);
  const sig = createHmac("sha256", env.RAZORPAY_WEBHOOK_SECRET)
    .update(raw)
    .digest("hex");
  await hook(sig).expect(200);
  await hook(sig).expect(200);
  const status = async () =>
    (await request(app).get("/subscriptions/me").set("authorization", token))
      .body;
  const first = await status();
  expect(first.is_active).toBe(true);
  const next = await checkout();
  await request(app)
    .post("/payments/mock-confirm")
    .set("authorization", token)
    .send({ order_id: next.order_id })
    .expect(200);
  expect((await status()).days_left).toBeGreaterThan(first.days_left + 26);
  await db.subscription.updateMany({
    where: { investor_id: investor!.id },
    data: { end_date: new Date(0) },
  });
  expect((await status()).is_active).toBe(false);
  await expireSubscriptions();
  expect(
    await db.subscription.count({
      where: { investor_id: investor!.id, status: "expired" },
    }),
  ).toBe(1);
});
test("abandoned pending checkout does not report an unpaid plan on /subscriptions/me", async () => {
  const { token } = await actor("investor", "approved");
  await request(app)
    .post("/subscriptions/checkout")
    .set("authorization", token)
    .send({ plan: "monthly" })
    .expect(201);
  const res = await request(app)
    .get("/subscriptions/me")
    .set("authorization", token)
    .expect(200);
  expect(res.body).toEqual({
    plan: "free",
    end_date: null,
    days_left: 0,
    is_active: false,
    renewal_cancelled: false,
  });
});
