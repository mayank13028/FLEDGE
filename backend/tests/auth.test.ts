import { expect, test } from "vitest";
import request from "supertest";
import { randomUUID } from "node:crypto";
import { app } from "../src/app.js";
import { db } from "../src/lib/db.js";
import { testMailbox } from "../src/lib/mail.js";
const create = async () => {
  const email = randomUUID() + "@example.test",
    password = "DemoTest123";
  await request(app)
    .post("/auth/signup")
    .send({ name: "Test Founder", email, password, role: "founder" })
    .expect(201);
  const otp = testMailbox.get(email)?.match(/\d{6}/)?.[0];
  expect(otp).toBeTruthy();
  return { email, password, otp };
};
test("verify, rotate refresh once, logout and reject revoked token", async () => {
  const { email, password, otp } = await create();
  await request(app).post("/auth/verify").send({ email, otp }).expect(200);
  const login = await request(app)
    .post("/auth/login")
    .send({ email, password })
    .expect(200);
  await request(app)
    .get("/auth/me")
    .set("authorization", "Bearer " + login.body.access_token)
    .expect(200);
  const refresh = await request(app)
    .post("/auth/refresh")
    .send({ refresh_token: login.body.refresh_token })
    .expect(200);
  await request(app)
    .post("/auth/refresh")
    .send({ refresh_token: login.body.refresh_token })
    .expect(401);
  await request(app)
    .post("/auth/logout")
    .send({ refresh_token: refresh.body.refresh_token })
    .expect(200);
  await request(app)
    .post("/auth/refresh")
    .send({ refresh_token: refresh.body.refresh_token })
    .expect(401);
});
test("wrong codes consume attempts and expired codes fail", async () => {
  const { email, otp } = await create();
  for (let i = 0; i < 5; i++)
    await request(app)
      .post("/auth/verify")
      .send({ email, otp: otp === "000000" ? "000001" : "000000" })
      .expect(400);
  await request(app).post("/auth/verify").send({ email, otp }).expect(400);
  const second = await create();
  await db.otp.updateMany({
    where: { user: { email: second.email } },
    data: { expires_at: new Date(0) },
  });
  await request(app)
    .post("/auth/verify")
    .send({ email: second.email, otp: second.otp })
    .expect(400);
});
