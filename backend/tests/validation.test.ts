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
