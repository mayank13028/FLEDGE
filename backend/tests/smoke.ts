import "dotenv/config";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import request from "supertest";
if (
  !process.env.DATABASE_URL ||
  !new URL(process.env.DATABASE_URL).pathname.endsWith("_test")
)
  throw new Error("Point DATABASE_URL at a dedicated database ending in _test");
Object.assign(process.env, {
  NODE_ENV: "test",
  AI_MOCK: "true",
  PAYMENT_MOCK: "true",
  EMAIL_MOCK: "true",
  STORAGE_PROVIDER: "local",
});
const { app } = await import("../src/app.js"),
  { db } = await import("../src/lib/db.js"),
  { testMailbox } = await import("../src/lib/mail.js"),
  { processJob } = await import("../src/jobs/worker.js"),
  { actor, profile } = await import("./fixture.js");
const api = request(app);
async function step<T>(label: string, fn: () => Promise<T>) {
  try {
    const r = await fn();
    console.log("PASS", label);
    return r;
  } catch (e) {
    console.error("FAIL", label);
    throw e;
  }
}
async function signup(role: "founder" | "investor") {
  const email = randomUUID() + "@example.test",
    password = randomUUID() + "A7";
  await api
    .post("/auth/signup")
    .send({
      role,
      email,
      password,
      name: "Demo " + role,
      phone: "+919010101010",
    })
    .expect(201);
  const otp = testMailbox.get(email)?.match(/\d{6}/)?.[0];
  assert.ok(otp);
  await api.post("/auth/verify").send({ email, otp }).expect(200);
  const login = await api
    .post("/auth/login")
    .send({ email, password })
    .expect(200);
  return { email, token: "Bearer " + login.body.access_token };
}
try {
  const founder = await step("Founder signup, OTP and login", () =>
    signup("founder"),
  );
  const pid = await step(
    "Save complete founder profile",
    async () =>
      (
        await api
          .post("/founder/profile")
          .set("authorization", founder.token)
          .send(profile)
          .expect(200)
      ).body.id as number,
  );
  await step("Submit, evaluate and publish Premium", async () => {
    await api
      .post("/founder/profile/submit")
      .set("authorization", founder.token)
      .expect(202);
    for (let n = 0; n < 50; n++) {
      await processJob();
      if (await db.evaluation.count({ where: { startup_id: pid } })) break;
    }
    const r = await api
      .get("/founder/dashboard")
      .set("authorization", founder.token)
      .expect(200);
    assert.equal(r.body.status, "live");
    assert.equal(r.body.ai_evaluation.category, "premium");
  });
  const inv = await step(
    "Investor signup and organisation approval",
    async () => {
      const i = await signup("investor"),
        admin = await actor("admin");
      const upload = await api
        .post("/files/upload")
        .set("authorization", i.token)
        .field("kind", "verification")
        .attach("file", Buffer.from("%PDF-1.4\nDemo proof\n%%EOF"), "proof.pdf")
        .expect(201);
      const v = await api
        .post("/investor/verification")
        .set("authorization", i.token)
        .send({ proof_url: upload.body.url })
        .expect(200);
      await api
        .post("/admin/investors/" + v.body.id + "/approve")
        .set("authorization", admin.token)
        .expect(200);
      return i;
    },
  );
  await step("Discover locked Premium card", async () => {
    const r = await api
      .get("/startups?limit=100")
      .set("authorization", inv.token)
      .expect(200);
    assert.equal(
      r.body.data.find((p: { id: number }) => p.id === pid).locked,
      true,
    );
    await api
      .get("/startups/" + pid)
      .set("authorization", inv.token)
      .expect(403);
  });
  await step("Mock checkout unlocks detail", async () => {
    const o = await api
      .post("/subscriptions/checkout")
      .set("authorization", inv.token)
      .send({ plan: "monthly" })
      .expect(201);
    await api
      .post("/payments/mock-confirm")
      .set("authorization", inv.token)
      .send({ order_id: o.body.order_id })
      .expect(200);
    const r = await api
      .get("/startups/" + pid)
      .set("authorization", inv.token)
      .expect(200);
    assert.equal(r.body.contact, undefined);
  });
  const iid = await step(
    "Express interest",
    async () =>
      (
        await api
          .post("/startups/" + pid + "/interest")
          .set("authorization", inv.token)
          .send({ message: "Interested in the pilot" })
          .expect(201)
      ).body.id as number,
  );
  await step("Founder accepts", async () => {
    await api
      .post("/founder/interests/" + iid + "/accept")
      .set("authorization", founder.token)
      .expect(200);
  });
  await step("Both parties receive mutual contact details", async () => {
    for (const [side, token, email] of [
      ["founder", founder.token, inv.email],
      ["investor", inv.token, founder.email],
    ]) {
      const r = await api
        .get("/" + side + "/connections")
        .set("authorization", token)
        .expect(200);
      assert.equal(r.body.data[0].contact.email, email);
    }
  });
} finally {
  await db.$disconnect();
}
