import request from "supertest";
import { expect, test } from "vitest";
import { app } from "../src/app.js";
import { db } from "../src/lib/db.js";
import { actor } from "./fixture.js";

test("the public spotlight ranks only explicitly approved, current live evaluations", async () => {
  const scores = {
    traction: 9,
    team: 8,
    market: 8,
    funding_history: 7,
    future_planning: 8,
    product: 9,
    ask_realism: 8,
  };
  async function candidate(name: string, total: number) {
    const { user, token } = await actor("founder");
    const p = await db.founder.create({
      data: { user_id: user.id, status: "live", company_name: name },
    });
    const e = await db.evaluation.create({
      data: {
        startup_id: p.id,
        total_score: total,
        criteria_scores: scores,
        criteria_reasons: {},
        category: "premium",
        summary: "Confidential",
        strengths: [],
        risks: [],
        improvement_tips: [],
        missing_fields: [],
        data_completeness: 1,
        model_name: "test",
        rubric_version: "test",
      },
    });
    await db.founder.update({
      where: { id: p.id },
      data: { current_ai_evaluation_id: e.id },
    });
    return {
      id: p.id,
      token,
      approval: { company_name: name, evaluation_id: e.id },
    };
  }
  const first = await candidate("First", 80),
    second = await candidate("Second", 90);
  const publicCard = async () =>
    (await request(app).get("/startups/spotlight").expect(200)).body.data;
  const approve = (c: typeof first) =>
    request(app)
      .put("/founder/spotlight")
      .set("Authorization", c.token)
      .send(c.approval);
  expect(await publicCard()).toBeNull();
  await request(app)
    .put("/founder/spotlight")
    .set("Authorization", first.token)
    .send(second.approval)
    .expect(409);
  await approve(first).expect(200);
  expect(await publicCard()).toEqual({
    company_name: "First",
    total_score: 80,
    criteria_scores: scores,
  });
  await approve(second).expect(200);
  expect((await publicCard()).company_name).toBe("Second");
  await db.founder.update({
    where: { id: second.id },
    data: { is_flagged: true },
  });
  expect((await publicCard()).company_name).toBe("First");
  await request(app)
    .delete("/founder/spotlight")
    .set("Authorization", first.token)
    .expect(200);
  expect(await publicCard()).toBeNull();
  await db.founder.update({
    where: { id: second.id },
    data: { is_flagged: false, current_ai_evaluation_id: null },
  });
  await approve(second).expect(409);
  expect(await publicCard()).toBeNull();
});
