import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterEach, beforeEach, expect, test } from "vitest";
import { app } from "../src/app.js";
import { env } from "../src/config/env.js";
import { db } from "../src/lib/db.js";
import { testMailbox } from "../src/lib/mail.js";

const original = env.DEMO_OTP_ENABLED;
beforeEach(() => {
  env.DEMO_OTP_ENABLED = true;
});
afterEach(() => {
  env.DEMO_OTP_ENABLED = original;
});

async function signup() {
  const email = randomUUID() + "@example.test";
  const password = "DemoTest123";
  await request(app)
    .post("/auth/signup")
    .send({ email, password, name: "Demo Founder", role: "founder" })
    .expect(201);
  return { email, password };
}

const verify = (email: string) =>
  request(app).post("/auth/verify").send({ email, otp: env.DEMO_OTP_CODE });

test("demo signup and resend skip email, then verification and login succeed", async () => {
  const account = await signup();
  await db.otp.updateMany({
    where: { user: { email: account.email } },
    data: { created_at: new Date(0) },
  });
  await request(app)
    .post("/auth/resend-otp")
    .send({ email: account.email })
    .expect(200);
  expect(testMailbox.has(account.email)).toBe(false);
  await verify(account.email).expect(200);
  expect(
    await db.user.findUnique({ where: { email: account.email } }),
  ).toMatchObject({ is_verified: true });
  await request(app).post("/auth/login").send(account).expect(200);
  await verify(account.email).expect(400);
});

test.each(["admin", "verified", "seeded", "legacy"])(
  "demo code rejects %s accounts with a pending OTP",
  async (kind) => {
    const { email } = await signup();
    const target =
      kind === "seeded"
        ? "founder14@fledge.example"
        : kind === "legacy"
          ? "vikram@orchidventures.test"
          : email;
    await db.user.update({
      where: { email },
      data: {
        email: target,
        role: kind === "admin" ? "admin" : "founder",
        is_verified: kind === "verified",
      },
    });
    try {
      await verify(target).expect(400);
    } finally {
      if (target !== email)
        await db.user.update({ where: { email: target }, data: { email } });
    }
  },
);

test("password reset still sends and requires the generated code", async () => {
  const { email } = await signup();
  await request(app).post("/auth/forgot-password").send({ email }).expect(200);
  const realCode = testMailbox.get(email)?.match(/\d{6}/)?.[0];
  expect(realCode).toBeTruthy();
  const reset = (otp: string | undefined) =>
    request(app)
      .post("/auth/reset-password")
      .send({ email, otp, password: "Replacement123" });
  await reset(env.DEMO_OTP_CODE).expect(400);
  await reset(realCode).expect(200);
});

test("wrong attempts exhaust the OTP even in demo mode", async () => {
  const { email } = await signup();
  const wrong = env.DEMO_OTP_CODE === "000000" ? "000001" : "000000";
  for (let i = 0; i < env.OTP_MAX_ATTEMPTS; i++) {
    await request(app)
      .post("/auth/verify")
      .send({ email, otp: wrong })
      .expect(400);
  }
  await verify(email).expect(400);
});

test("public config exposes the demo code only while enabled", async () => {
  await request(app)
    .get("/auth/config")
    .expect("Cache-Control", "no-store")
    .expect(200, {
      demo_otp_enabled: true,
      demo_otp_code: env.DEMO_OTP_CODE,
    });
  env.DEMO_OTP_ENABLED = false;
  const { email } = await signup();
  expect(testMailbox.has(email)).toBe(true);
  await verify(email).expect(400);
  await request(app)
    .get("/auth/config")
    .expect(200, { demo_otp_enabled: false, demo_otp_code: null });
});
