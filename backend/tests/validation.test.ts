import { test, expect } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { actor } from "./fixture.js";
import { randomUUID } from "node:crypto";
test("pagination and verification rejection reach their database routes", async () => {
  const investor = await actor("investor", "pending");
  const admin = await actor("admin");
  for (const path of ["/subscriptions/history", "/reports/mine"]) {
    const response = await request(app)
      .get(path + "?page=2&limit=3")
      .set("authorization", investor.token)
      .expect(200);
    expect(response.body.meta).toMatchObject({ page: 2, limit: 3 });
  }
  const rejection = "/admin/investors/" + investor.investor!.id + "/reject";
  await request(app).post(rejection).set("authorization", admin.token).send({ reason: "Proof expired" }).expect(200);
  await request(app).post(rejection).set("authorization", admin.token).expect(200);
});
test("unknown fields, oversized input and rate limits", async () => {
  const f = await actor("founder");
  await request(app)
    .get("/founder/profile?user_id=2")
    .set("authorization", f.token)
    .expect(422);
  await request(app)
    .post("/founder/profile")
    .set("authorization", f.token)
    .send({ bogus: "no" })
    .expect(422);
  await request(app)
    .post("/founder/profile")
    .set("authorization", f.token)
    .send({ problem: "x".repeat(300000) })
    .expect(413);
  const email = randomUUID() + "@example.test";
  for (let i = 0; i < 10; i++)
    await request(app)
      .post("/auth/login")
      .send({ email, password: "incorrect" })
      .expect(401);
  const r = await request(app)
    .post("/auth/login")
    .send({ email, password: "incorrect" })
    .expect(429);
  expect(r.body.error.code).toBe("RATE_LIMIT");
});
test("paginated routes accept query params and investor reject accepts optional reason", async () => {
  const adminActor = await actor("admin");
  const invWithReason = await actor("investor", "pending");
  const invEmpty = await actor("investor", "pending");
  const invNoBody = await actor("investor", "pending");
  const history = await request(app)
    .get("/subscriptions/history?page=2&limit=5")
    .set("authorization", invWithReason.token)
    .expect(200);
  expect(history.body.meta).toMatchObject({ page: 2, limit: 5 });
  const reports = await request(app)
    .get("/reports/mine?page=2&limit=5")
    .set("authorization", invWithReason.token)
    .expect(200);
  expect(reports.body.meta).toMatchObject({ page: 2, limit: 5 });
  const rejectedWithReason = await request(app)
    .post(`/admin/investors/${invWithReason.investor!.id}/reject`)
    .set("authorization", adminActor.token)
    .send({ reason: "Incomplete registration documents" })
    .expect(200);
  expect(rejectedWithReason.body.verification_status).toBe("rejected");
  const rejectedEmpty = await request(app)
    .post(`/admin/investors/${invEmpty.investor!.id}/reject`)
    .set("authorization", adminActor.token)
    .send({})
    .expect(200);
  expect(rejectedEmpty.body.verification_status).toBe("rejected");
  const rejectedNoBody = await request(app)
    .post(`/admin/investors/${invNoBody.investor!.id}/reject`)
    .set("authorization", adminActor.token)
    .expect(200);
  expect(rejectedNoBody.body.verification_status).toBe("rejected");
  await request(app)
    .post(`/admin/investors/${invNoBody.investor!.id}/approve`)
    .set("authorization", adminActor.token)
    .send({ reason: "not allowed" })
    .expect(422);
});
