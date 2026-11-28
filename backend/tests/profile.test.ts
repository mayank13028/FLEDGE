import { expect, test } from "vitest";
import { app } from "../src/app.js";
import request from "supertest";
import { db } from "../src/lib/db.js";
import { randomUUID } from "node:crypto";
import { issue } from "../src/modules/auth/tokens.js";
import { completion } from "../src/modules/founder/profile.js";
test("draft save, replacement arrays and missing submission fields", async () => {
  const user = await db.user.create({
    data: {
      name: "Founder",
      role: "founder",
      is_verified: true,
      email: randomUUID() + "@example.test",
      password_hash: "disabled",
    },
  });
  const token = "Bearer " + issue(user.id, "access").token;
  const body = {
    company_name: "<b>Seed</b>",
    shareholding: [{ holder_name: "Founder", percentage: 100 }],
  };
  const draft = await request(app)
    .post("/founder/profile")
    .set("Authorization", token)
    .send(body)
    .expect(200);
  expect(draft.body.company_name).toBe("Seed");
  expect(draft.body.completion_pct).toBe(10);
  await request(app)
    .put("/founder/profile")
    .set("Authorization", token)
    .send({ shareholding: [] })
    .expect(200);
  const result = await request(app)
    .post("/founder/profile/submit")
    .set("Authorization", token)
    .expect(422);
  expect(result.body.error.details).toContain("shareholding");
  expect(completion({}).percent).toBe(0);
  await request(app)
    .post("/founder/profile")
    .set("Authorization", token)
    .send({ logo_url: "/files/99999999999" })
    .expect(422);
  await request(app)
    .post("/founder/profile")
    .set("Authorization", token)
    .send({ logo_url: "/files/2147483648" })
    .expect(422);
});
