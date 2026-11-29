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
      logo_url: "/logos/khetcool.svg",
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
  expect(card).not.toHaveProperty("logo_url");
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

test("uploaded founder logo follows the startup through investor and founder views", async () => {
  const founder = await actor("founder"),
    investor = await actor("investor", "approved"),
    admin = await actor("admin");
  const get = (path: string, token = investor.token) =>
    request(app).get(path).set("authorization", token).expect(200);
  const logo = await request(app)
    .post("/files/upload")
    .set("authorization", founder.token)
    .field("kind", "logo")
    .attach(
      "file",
      Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9WHaDhAAAAAASUVORK5CYII=",
        "base64",
      ),
      "logo.png",
    )
    .expect(201);
  const url = logo.body.url;
  await request(app)
    .put("/founder/profile")
    .set("authorization", founder.token)
    .send({ company_name: "Logo Test", logo_url: url })
    .expect(200);
  const p = await db.founder.update({
    where: { user_id: founder.user.id },
    data: { status: "live", category_override: "normal" },
  });
  const detail = "/startups/" + p.id;
  expect((await get(detail)).body.logo_url).toBe(url);
  await get(url);
  await request(app)
    .post(detail + "/save")
    .set("authorization", investor.token)
    .expect(200);
  const interest = await request(app)
    .post(detail + "/interest")
    .set("authorization", investor.token)
    .send({})
    .expect(201);
  await request(app)
    .post("/founder/interests/" + interest.body.id + "/accept")
    .set("authorization", founder.token)
    .expect(200);
  for (const [path, token] of [
    ["/founder/dashboard", founder.token],
    ["/founder/profile", founder.token],
  ]) {
    expect((await get(path, token)).body.logo_url).toBe(url);
  }
  for (const [path, token] of [
    ["/startups", investor.token],
    ["/admin/startups", admin.token],
    ["/investor/saved", investor.token],
    ["/investor/recently-viewed", investor.token],
    ["/investor/interests", investor.token],
    ["/investor/connections", investor.token],
    ["/notifications", founder.token],
  ]) {
    expect((await get(path, token)).body.data).toContainEqual(
      expect.objectContaining({ logo_url: url }),
    );
  }
  const dashboard = (await get("/investor/dashboard")).body;
  for (const key of ["saved", "recently_viewed", "interests", "connections"])
    expect(dashboard[key]).toContainEqual(
      expect.objectContaining({ logo_url: url }),
    );
  await request(app)
    .put("/founder/profile")
    .set("authorization", founder.token)
    .send({ logo_url: null })
    .expect(200);
  expect(
    (await get("/founder/profile", founder.token)).body.logo_url,
  ).toBeNull();
});
