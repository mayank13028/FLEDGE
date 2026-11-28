import { expect, test } from "vitest";
import { app } from "../src/app.js";
import request from "supertest";
import { db } from "../src/lib/db.js";
import { randomUUID } from "node:crypto";
import { issue } from "../src/modules/auth/tokens.js";
import { completion } from "../src/modules/founder/profile.js";
import { processJob } from "../src/jobs/worker.js";
import { actor, profile } from "./fixture.js";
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
test("submit succeeds with all required fields filled and no video_url", async () => {
  const user = await db.user.create({
    data: {
      name: "Founder No Video",
      role: "founder",
      is_verified: true,
      email: randomUUID() + "@example.test",
      password_hash: "disabled",
    },
  });
  const token = "Bearer " + issue(user.id, "access").token;
  const saved = await request(app)
    .post("/founder/profile")
    .set("Authorization", token)
    .send({
      company_name: "NoVideo Co",
      sector: "fintech",
      stage: "mvp",
      location: "Bengaluru",
      problem: "Manual reconciliation",
      solution: "Automated ledger",
      target_market: "SMBs",
      business_model: "SaaS",
      revenue: 0,
      users_count: 0,
      team_size: 2,
      ask_amount: 5000000,
      equity_offered: 10,
      use_of_funds: "Engineering",
      roadmap_1y: "Launch v1",
      roadmap_3y: "Expand",
      growth_plan: "Inbound",
      competitors: "Legacy ERPs",
      shareholding: [{ holder_name: "Founder", percentage: 100 }],
    })
    .expect(200);
  expect(saved.body.completion_pct).toBe(96);

  const submitted = await request(app)
    .post("/founder/profile/submit")
    .set("Authorization", token)
    .send({})
    .expect(202);
  expect(submitted.body.status).toBe("under_review");
  await processJob();
});
test("admin re-evaluate blocks incomplete drafts and allows complete profiles", async () => {
  const admin = await actor("admin");
  const founder = await actor("founder");
  const draft = await request(app)
    .post("/founder/profile")
    .set("Authorization", founder.token)
    .send({ company_name: "Incomplete Draft" })
    .expect(200);
  const startupId = draft.body.id as number;
  const blocked = await request(app)
    .post(`/admin/startups/${startupId}/re-evaluate`)
    .set("Authorization", admin.token)
    .send({})
    .expect(422);
  expect(blocked.body.error.code).toBe("INCOMPLETE_PROFILE");
  expect(blocked.body.error.details).toEqual(
    expect.arrayContaining(["shareholding", "problem"]),
  );
  expect(blocked.body.error.details).not.toContain("video_url");
  expect(await db.job.count({ where: { startup_id: startupId } })).toBe(0);
  const stillDraft = await db.founder.findUniqueOrThrow({
    where: { id: startupId },
  });
  expect(stillDraft.status).toBe("draft");

  await request(app)
    .post("/founder/profile")
    .set("Authorization", founder.token)
    .send(profile)
    .expect(200);
  await request(app)
    .post(`/admin/startups/${startupId}/re-evaluate`)
    .set("Authorization", admin.token)
    .send({})
    .expect(202);
  expect(
    await db.job.count({ where: { startup_id: startupId, status: "queued" } }),
  ).toBe(1);
  const underReview = await db.founder.findUniqueOrThrow({
    where: { id: startupId },
  });
  expect(underReview.status).toBe("under_review");
  await processJob();
});
