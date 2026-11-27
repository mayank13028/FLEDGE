import { expect, test } from "vitest";
import request from "supertest";
import { app } from "../src/app.js";
import { actor } from "./fixture.js";
test("verification uploads remain private and validate content", async () => {
  const owner = await actor("investor"),
    other = await actor("investor", "approved"),
    admin = await actor("admin");
  const post = (data: Buffer) =>
    request(app)
      .post("/files/upload")
      .set("authorization", owner.token)
      .field("kind", "verification")
      .attach("file", data, "proof.pdf");
  await post(Buffer.from("plain text pretending to be a PDF")).expect(422);
  const uploaded = await post(Buffer.from("%PDF-1.4\nProof\n%%EOF")).expect(
    201,
  );
  for (const [token, code] of [
    [owner.token, 200],
    [other.token, 403],
    [admin.token, 200],
  ] as const)
    await request(app)
      .get(uploaded.body.url)
      .set("authorization", token)
      .expect(code);
  const deleted = await request(app)
    .delete(uploaded.body.url)
    .set("authorization", owner.token)
    .expect(200);
  expect(deleted.body.success).toBe(true);
});
