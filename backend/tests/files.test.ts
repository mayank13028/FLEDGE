import { expect, test } from "vitest";
import { unlink } from "node:fs/promises";
import request from "supertest";
import { app } from "../src/app.js";
import { db } from "../src/lib/db.js";
import { localPath } from "../src/modules/files/storage.js";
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
  const second = await post(Buffer.from("%PDF-1.4\nMissing\n%%EOF")).expect(
    201,
  );
  const record = await db.file.findUniqueOrThrow({
    where: { id: second.body.id },
  });
  await unlink(localPath(record.storage_key));
  const missingDeleted = await request(app)
    .delete(second.body.url)
    .set("authorization", owner.token)
    .expect(200);
  expect(missingDeleted.body.success).toBe(true);
});

test("a founder can upload and retrieve a pitch video with the original bytes", async () => {
  const founder = await actor("founder");
  const video = Buffer.concat([
    Buffer.from("000000186674797069736f6d0000000069736f6d6d703432", "hex"),
    Buffer.alloc(2 * 1024 * 1024),
  ]);
  const uploaded = await request(app)
    .post("/files/upload")
    .set("authorization", founder.token)
    .field("kind", "video")
    .attach("file", video, "pitch.mp4")
    .expect(201);
  const downloaded = await request(app)
    .get(uploaded.body.url)
    .set("authorization", founder.token)
    .buffer(true)
    .parse((response, done) => {
      const chunks: Buffer[] = [];
      response.on("data", (chunk: Buffer) => chunks.push(chunk));
      response.on("end", () => done(null, Buffer.concat(chunks)));
      response.on("error", done);
    })
    .expect("Content-Type", "video/mp4")
    .expect(200);
  expect(video.equals(downloaded.body)).toBe(true);
  await request(app)
    .delete(uploaded.body.url)
    .set("authorization", founder.token)
    .expect(200);
});
