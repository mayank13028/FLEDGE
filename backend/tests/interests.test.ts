import { test, expect } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { actor } from "./fixture.js";
import { db } from "../src/lib/db.js";
test("contacts are private before acceptance, terminal transition is owner-only and idempotent", async () => {
  const a = await actor("founder"),
    b = await actor("founder"),
    i = await actor("investor", "approved"),
    other = await actor("investor", "approved");
  const p = await db.founder.create({
    data: { user_id: a.user.id, status: "live", category_override: "normal" },
  });
  const submit = () =>
    request(app)
      .post("/startups/" + p.id + "/interest")
      .set("authorization", i.token)
      .send({ message: "Interested" });
  const { body } = await submit().expect(201);
  await submit().expect(409);
  for (const [path, token] of [
    ["/startups/" + p.id, i.token],
    ["/founder/interests", a.token],
    ["/investor/connections", i.token],
    ["/notifications", a.token],
  ]) {
    const r = await request(app)
      .get(path)
      .set("authorization", token)
      .expect(200);
    expect(r.text).not.toContain(a.user.email);
    expect(r.text).not.toContain(i.user.email);
    expect(r.text).not.toContain(i.user.phone!);
  }
  const respond = (token: string, action = "accept") =>
    request(app)
      .post("/founder/interests/" + body.id + "/" + action)
      .set("authorization", token);
  await respond(b.token).expect(403);
  await respond(a.token).expect(200);
  await respond(a.token).expect(200);
  await respond(a.token, "decline").expect(409);
  expect(await db.connection.count({ where: { interest_id: body.id } })).toBe(
    1,
  );
  for (const [path, token, email] of [
    ["/investor/connections", i.token, a.user.email],
    ["/founder/connections", a.token, i.user.email],
  ]) {
    const r = await request(app)
      .get(path)
      .set("authorization", token)
      .expect(200);
    expect(r.body.data[0].contact.email).toBe(email);
  }
  expect(
    (
      await request(app)
        .get("/investor/connections")
        .set("authorization", other.token)
    ).body.data,
  ).toEqual([]);
});

test("interest text survives submission, redaction, founder delivery and re-expression", async () => {
  const founder = await actor("founder");
  const investor = await actor("investor", "approved");
  const startup = await db.founder.create({
    data: {
      user_id: founder.user.id,
      status: "live",
      category_override: "normal",
    },
  });
  const endpoint = "/startups/" + startup.id + "/interest";
  const send = (message: string) =>
    request(app)
      .post(endpoint)
      .set("authorization", investor.token)
      .send({ message });
  const text =
    "  Q3: 12.5% & 1234567 units by 2026-11-29.\nEmail jane+vc@example.org or call +91 98765 43210.  ";
  const expected =
    "  Q3: 12.5% & 1234567 units by 2026-11-29.\nEmail [contact hidden] or call [contact hidden].  ";
  await send("x".repeat(501)).expect(422);
  const first = await send(text).expect(201);
  const stored = await db.interest.findUniqueOrThrow({
    where: { id: first.body.id },
  });
  expect(stored.message).toBe(expected);
  const inbox = await request(app)
    .get("/founder/interests")
    .set("authorization", founder.token)
    .expect(200);
  expect(inbox.body.data[0].message).toBe(expected);
  const notifications = await request(app)
    .get("/notifications")
    .set("authorization", founder.token)
    .expect(200);
  expect(notifications.body.data[0].message).toBe(
    "A verified investor expressed interest in your startup.\n" + expected,
  );
  await request(app)
    .delete(endpoint)
    .set("authorization", investor.token)
    .expect(200);
  const next = await send("x".repeat(500)).expect(201);
  expect(next.body.message).toHaveLength(500);
  expect(next.body.id).not.toBe(first.body.id);
});
