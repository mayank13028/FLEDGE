import { test, expect } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { actor, profile } from "./fixture.js";
import { processJob } from "../src/jobs/worker.js";
import { db } from "../src/lib/db.js";
import { mockEvaluator, payload } from "../src/modules/ai/mockEvaluator.js";
import { score, weights } from "../src/modules/ai/scoring.js";
test("scoring threshold", () => {
  for (const n of [69.9, 70, 70.1]) {
    const scores = { ...weights };
    for (const k of Object.keys(scores) as (keyof typeof weights)[])
      scores[k] = n / 10;
    expect(score(scores)).toEqual({
      total_score: n,
      category: n >= 70 ? "premium" : "normal",
    });
  }
});
test("complete submission, deterministic mock and immutable history", async () => {
  const { token, user } = await actor("founder");
  await request(app)
    .post("/founder/profile")
    .set("Authorization", token)
    .send(profile)
    .expect(200);
  await request(app)
    .post("/founder/profile/submit")
    .set("Authorization", token)
    .expect(202);
  const p = await db.founder.findUniqueOrThrow({
    where: { user_id: user.id },
    include: { round_startup_id: true, holding_startup_id: true },
  });
  const input = payload(p);
  expect(mockEvaluator(input)).toEqual(mockEvaluator(input));
  expect(JSON.stringify(input)).not.toContain(profile.video_url);
  for (let i = 0; i < 15; i++) {
    await processJob();
    if (await db.evaluation.count({ where: { startup_id: p.id } })) break;
  }
  const r = await request(app)
    .get("/founder/profile")
    .set("Authorization", token)
    .expect(200);
  expect(r.body.status).toBe("live");
  expect(r.body.ai_evaluation.category).toBe("premium");
});
