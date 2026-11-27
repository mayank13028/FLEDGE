import { expect, test } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
test("liveness and request correlation", async () => {
  const res = await request(app).get("/health").expect(200);
  expect(res.body).toEqual({ status: "ok" });
  expect(res.headers["x-request-id"]).toBeTruthy();
});
test("PostgreSQL readiness", async () => {
  await request(app).get("/health/ready").expect(200, { status: "ready" });
});
