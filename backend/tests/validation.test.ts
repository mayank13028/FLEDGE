import { test, expect } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { actor } from "./fixture.js";
import { randomUUID } from "node:crypto";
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
