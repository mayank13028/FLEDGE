// Drive the installed backend client across HTTP, without touching the application database.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

Object.assign(process.env, {
  DATABASE_URL: "postgresql://unused@localhost/contract_test",
  JWT_ACCESS_SECRET: randomBytes(32).toString("hex"),
  JWT_REFRESH_SECRET: randomBytes(32).toString("hex"),
  AI_MOCK: "false",
  AI_RECOMMEND: "true",
  AI_TIPS: "true",
});
const { evaluate } = await import("../../backend/src/modules/ai/client.ts");
const { recommend, tips } = await import("../../backend/src/modules/ai/optional.ts");
const { profile } = await import("../../backend/tests/fixture.ts");
const { payload } = await import("../../backend/src/modules/ai/mockEvaluator.ts");
const fixture = payload({...profile,id:100,founded_on:null,round_startup_id:profile.funding_history,holding_startup_id:profile.shareholding});
const evaluated = await evaluate(fixture);
assert.equal(evaluated.startup_id,100);
const dataset=JSON.parse(await readFile(fileURLToPath(new URL("../evals/dataset.json",import.meta.url)),"utf8"));
for(const row of [dataset[0],dataset[10]]) {
  const result=await evaluate(row.input);
  assert.equal(result.category,row.expected_category);
  console.log(JSON.stringify(result,null,2));
}
assert.deepEqual(await recommend({interested_sectors:["agritech"],preferred_stages:["mvp"],candidates:[{startup_id:1,sector:"agritech",stage:"mvp"}]}),{startup_ids:[1]});
const advice=await tips({startup_id:100,criteria_scores:evaluated.criteria_scores,missing_fields:[]});
assert.ok(advice.improvement_tips.length>=3);
console.log("PASS actual backend fixture, Premium, Normal, recommendations and tips");
