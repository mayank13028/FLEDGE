import { test, expect } from "vitest";
import request from "supertest";
import { actor } from "./fixture.js";
import { app } from "../src/app.js";
import { db } from "../src/lib/db.js";
test("role, verification, subscription and ownership access matrix", async () => {
  const f = await actor("founder"),
    g = await actor("founder"),
    admin = await actor("admin"),
    pending = await actor("investor"),
    free = await actor("investor", "approved"),
    paid = await actor("investor", "approved"),
    expired = await actor("investor", "approved");
  const normal = await db.founder.create({
    data: { user_id: f.user.id, status: "live", category_override: "normal" },
  });
  const premium = await db.founder.create({
    data: { user_id: g.user.id, status: "live", category_override: "premium" },
  });
  for (const [a, delta] of [
    [paid, 86400000],
    [expired, -86400000],
  ] as const)
    await db.subscription.create({
      data: {
        investor_id: a.investor!.id,
        plan: "monthly",
        status: "active",
        start_date: new Date(0),
        end_date: new Date(Date.now() + delta),
      },
    });
  const matrix: [string, number[]][] = [
    ["", [401, 401, 401, 401, 401]],
    [f.token, [403, 403, 403, 403, 403]],
    [pending.token, [403, 403, 403, 403, 403]],
    [free.token, [200, 200, 403, 403, 403]],
    [paid.token, [200, 200, 200, 201, 403]],
    [expired.token, [200, 200, 403, 403, 403]],
    [admin.token, [403, 403, 403, 403, 200]],
  ];
  for (const [token, codes] of matrix) {
    const calls = [
      request(app).get("/startups"),
      request(app).get("/startups/" + normal.id),
      request(app).get("/startups/" + premium.id),
      request(app).post("/startups/" + premium.id + "/interest"),
      request(app).get("/admin/stats"),
    ];
    for (const [i, call] of calls.entries()) {
      if (token) call.set("authorization", token);
      await call.expect(codes[i]);
    }
  }
  const override = await request(app)
    .post("/admin/startups/" + premium.id + "/category")
    .set("authorization", admin.token)
    .send({ category: "normal", reason: "Reviewed evidence" })
    .expect(200);
  expect(override.body.category).toBe("normal");
  expect(await db.override.count({ where: { startup_id: premium.id } })).toBe(
    1,
  );
  expect(
    await db.audit.count({
      where: { entity_id: premium.id, action: "category_override" },
    }),
  ).toBe(1);
  await request(app)
    .get("/startups/" + premium.id)
    .set("authorization", free.token)
    .expect(200);
  await request(app)
    .put("/founder/profile")
    .set("authorization", f.token)
    .send({ user_id: g.user.id })
    .expect(422);
  await request(app)
    .post("/startups/" + normal.id + "/save")
    .set("authorization", free.token)
    .expect(200);
  expect(
    (await request(app).get("/investor/saved").set("authorization", paid.token))
      .body.data,
  ).toEqual([]);
});
