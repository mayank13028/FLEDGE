import { test, expect, describe, beforeEach, afterEach, vi } from "vitest";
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
test("payload scrubs URLs, credentials and newline-split phone numbers case-insensitively", () => {
  const sample = {
    id: 42,
    created_at: new Date(),
    user_id: 1,
    company_name: "Demo",
    tagline: null,
    logo_url: null,
    sector: "fintech",
    stage: "mvp",
    location: "Pune",
    founded_on: null,
    website: null,
    problem: "See HTTPS://evil.example/deck and ftp://files.example.org/a",
    solution: "Password: secretValue123 API_KEY=topsecret passwd: abc",
    target_market: "Call 98765\n43210 or 98765\t43211 or founder@example.test",
    business_model: "B2B SaaS",
    revenue: BigInt(1000000000),
    users_count: 100,
    team_size: 4,
    ask_amount: BigInt(500000000),
    equity_offered: 10,
    use_of_funds: "Hiring",
    roadmap_1y: "Grow",
    roadmap_3y: "Scale",
    growth_plan: "IDs 1234567890123456789012345 and 12345 67890 12345 67890 12345",
    competitors: "café@example.com and founder@büro.de",
    deck_url: null,
    financials_url: null,
    video_url: null,
    status: "draft",
    views_count: 0,
    completion_pct: 80,
    submitted_at: null,
    current_ai_evaluation_id: null,
    spotlight_evaluation_id: null,
    spotlight_company_name: null,
    category_override: null,
    is_flagged: false,
    updated_at: new Date(),
    round_startup_id: [
      {
        id: 1,
        created_at: new Date(),
        startup_id: 42,
        round_name: "Seed",
        amount: BigInt(10000000),
        investors: "http://angel.example/list",
        raised_on: null,
      },
    ],
    holding_startup_id: [],
  } as Parameters<typeof payload>[0];
  const serialized = JSON.stringify(payload(sample));
  for (const leaked of [
    "HTTPS://",
    "ftp://",
    "http://",
    "Password:",
    "API_KEY=",
    "passwd:",
    "98765",
    "43210",
    "43211",
    "1234567890",
    "12345",
    "67890",
    "founder@example.test",
    "café@example.com",
    "founder@büro.de",
    "café",
    "büro.de",
  ]) {
    expect(serialized).not.toContain(leaked);
  }
});
describe("evaluate client retry and circuit breaker isolation", () => {
  const input = {
    startup_id: 77,
    company: { name: "Acme", sector: "saas", stage: "mvp", location: "Pune", founded_on: "" },
    fundamentals: {
      problem: "Problem",
      solution: "Solution",
      target_market: "Market",
      business_model: "SaaS",
      revenue: 1000000000,
      users_count: 100,
      team_size: 5,
    },
    funding: {
      previous_rounds: [],
      shareholding: [{ holder: "Founders", percentage: 100 }],
      ask_amount: 500000000,
      equity_offered: 10,
      use_of_funds: "Product",
    },
    future_planning: {
      roadmap_1y: "Ship",
      roadmap_3y: "Scale",
      growth_plan: "Sales",
      competitors: "Others",
    },
  } as Parameters<typeof mockEvaluator>[0];

  beforeEach(() => {
    vi.resetModules();
    vi.useFakeTimers();
    vi.stubEnv("AI_MOCK", "false");
    vi.stubEnv("AI_MODULE_URL", "http://ai.local");
    vi.stubEnv("AI_MODULE_API_KEY", "test-key");
    vi.stubEnv("AI_MAX_RETRIES", "1");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.useRealTimers();
    vi.resetModules();
  });

  test("400 and 422 fail fast without retrying or tripping the circuit breaker", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response("bad input", { status: 400 }))
      .mockResolvedValueOnce(new Response("unprocessable", { status: 422 }))
      .mockResolvedValueOnce(new Response("unprocessable", { status: 422 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify(mockEvaluator(input)), { status: 200 }),
      );
    vi.stubGlobal("fetch", fetchMock);
    const { evaluate } = await import("../src/modules/ai/client.js");
    await expect(evaluate(input)).rejects.toThrow("Evaluation service rejected request");
    await expect(evaluate(input)).rejects.toThrow("Evaluation service rejected request");
    await expect(evaluate(input)).rejects.toThrow("Evaluation service rejected request");
    expect(fetchMock).toHaveBeenCalledTimes(3);
    const result = await evaluate(input);
    expect(result.startup_id).toBe(77);
    expect(fetchMock).toHaveBeenCalledTimes(4);
  });

  test("429 retries, trips breaker after 3 failures, and resets both failures and openUntil after cooldown", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementation(() => Promise.resolve(new Response("rate limited", { status: 429 })));
    vi.stubGlobal("fetch", fetchMock);
    const { evaluate } = await import("../src/modules/ai/client.js");
    for (let i = 0; i < 3; i++) {
      await expect(evaluate(input)).rejects.toThrow("Evaluation service unavailable");
    }
    expect(fetchMock).toHaveBeenCalledTimes(6);
    await expect(evaluate(input)).rejects.toThrow("Evaluation service temporarily unavailable");
    expect(fetchMock).toHaveBeenCalledTimes(6);

    vi.advanceTimersByTime(30000);
    fetchMock.mockReset();
    fetchMock
      .mockResolvedValueOnce(new Response("err", { status: 500 }))
      .mockResolvedValueOnce(new Response("err", { status: 500 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify(mockEvaluator(input)), { status: 200 }),
      );
    await expect(evaluate(input)).rejects.toThrow("Evaluation service unavailable");
    const recovered = await evaluate(input);
    expect(recovered.startup_id).toBe(77);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
});
describe("permanent AI job failure recovery", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  test("reverts startup to editable draft, preserves failure info for admins, and allows edit + resubmit", async () => {
    const founder = await actor("founder");
    const admin = await actor("admin");
    const saved = await request(app)
      .post("/founder/profile")
      .set("Authorization", founder.token)
      .send(profile)
      .expect(200);
    const startupId = saved.body.id as number;
    await request(app)
      .post("/founder/profile/submit")
      .set("Authorization", founder.token)
      .expect(202);

    vi.resetModules();
    vi.stubEnv("AI_MOCK", "false");
    vi.stubEnv("AI_MODULE_URL", "http://ai.local");
    vi.stubEnv("AI_MODULE_API_KEY", "test-key");
    vi.stubEnv("AI_MAX_RETRIES", "0");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(() =>
        Promise.resolve(new Response("down", { status: 503 })),
      ),
    );
    const { processJob: runJob } = await import("../src/jobs/worker.js");
    const { db: workerDb } = await import("../src/lib/db.js");
    try {
      for (let attempt = 1; attempt <= 3; attempt++) {
        await db.job.updateMany({
          where: { startup_id: startupId, status: "queued" },
          data: { run_after: new Date(0) },
        });
        await runJob();
        const job = await db.job.findFirstOrThrow({
          where: { startup_id: startupId },
          orderBy: { id: "desc" },
        });
        expect(job.attempts).toBe(attempt);
        if (attempt < 3) {
          expect(job.status).toBe("queued");
          const mid = await request(app)
            .get("/founder/profile")
            .set("Authorization", founder.token)
            .expect(200);
          expect(mid.body.status).toBe("under_review");
        } else {
          expect(job.status).toBe("failed");
          expect(job.last_error).toBe("Evaluation service unavailable");
          expect(job.finished_at).not.toBeNull();
        }
      }
    } finally {
      await workerDb.$disconnect();
    }

    const afterFail = await request(app)
      .get("/founder/profile")
      .set("Authorization", founder.token)
      .expect(200);
    expect(afterFail.body.status).toBe("draft");

    const adminNotes = await request(app)
      .get("/notifications")
      .set("Authorization", admin.token)
      .expect(200);
    expect(adminNotes.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "evaluation_failed",
          meta: expect.objectContaining({
            startup_id: startupId,
            last_error: "Evaluation service unavailable",
          }),
        }),
      ]),
    );

    const founderNotes = await request(app)
      .get("/notifications")
      .set("Authorization", founder.token)
      .expect(200);
    expect(founderNotes.body.data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          type: "evaluation_failed",
          meta: expect.objectContaining({ startup_id: startupId }),
        }),
      ]),
    );

    const edited = await request(app)
      .put("/founder/profile")
      .set("Authorization", founder.token)
      .send({ tagline: "Updated after transient AI outage" })
      .expect(200);
    expect(edited.body.status).toBe("draft");
    expect(edited.body.tagline).toBe("Updated after transient AI outage");

    await request(app)
      .post("/founder/profile/submit")
      .set("Authorization", founder.token)
      .expect(202);
    expect(
      await db.job.count({
        where: { startup_id: startupId, status: "queued" },
      }),
    ).toBe(1);
    await processJob();
  });
});
