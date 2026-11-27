import { test, expect } from "vitest";
import { app } from "../src/app.js";
import { db } from "../src/lib/db.js";
import { actor } from "./fixture.js";
import request from "supertest";
test("verified investors see redacted Premium and can view Normal once per day", async () => {
  const { user } = await actor("founder");
  const p = await db.founder.create({
    data: {
      user_id: user.id,
      company_name: "Protected brand",
      status: "live",
      category_override: "premium",
    },
  });
  const approved = await actor("investor", "approved"),
    pending = await actor("investor");
  await request(app)
    .get("/startups")
    .set("Authorization", pending.token)
    .expect(403);
  const list = await request(app)
    .get("/startups")
    .set("Authorization", approved.token)
    .expect(200);
  const card = list.body.data.find((r: { id: number }) => r.id === p.id);
  expect(card.locked).toBe(true);
  expect(card.company_name).toBeUndefined();
  await request(app)
    .get("/startups/" + p.id)
    .set("Authorization", approved.token)
    .expect(403);
  await db.founder.update({
    where: { id: p.id },
    data: { category_override: "normal" },
  });
  for (let i = 0; i < 2; i++)
    await request(app)
      .get("/startups/" + p.id)
      .set("Authorization", approved.token)
      .expect(200);
  expect(await db.view.count({ where: { startup_id: p.id } })).toBe(1);
});
