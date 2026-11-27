import { Router } from "express";
import type { FileKind, Role } from "@prisma/client";
import multer from "multer";
import { randomUUID } from "node:crypto";
import { fileTypeFromBuffer } from "file-type";
import { z } from "zod";
import rateLimit from "express-rate-limit";
import { db } from "../../lib/db.js";
import { route, subject, fail, id } from "../../lib/http.js";
import { env } from "../../config/env.js";
import { storage } from "./storage.js";
import { accessible } from "../startups/accessPolicy.js";
const allowed: Record<FileKind, string[]> = {
  logo: ["image/png", "image/jpeg", "image/webp"],
  deck: ["application/pdf"],
  financials: [
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    "text/csv",
  ],
  verification: ["application/pdf", "image/jpeg", "image/png"],
  video: ["video/mp4", "video/webm"],
};
const kind = z.enum(["logo", "deck", "financials", "verification", "video"]);
export const files = Router();
const upload = multer({
  limits: {
    fileSize:
      Math.max(3, env.MAX_UPLOAD_MB_VIDEO, env.MAX_UPLOAD_MB_DOC) * 1048576,
    files: 1,
    fields: 1,
    parts: 3,
  },
});
files.post(
  "/upload",
  rateLimit({
    windowMs: 60000,
    limit: 8,
    message: {
      error: {
        code: "RATE_LIMIT",
        message: "Upload limit reached",
        details: [],
      },
    },
  }),
  upload.single("file"),
  route(async (req, res) => {
    const input = z.object({ kind }).strict().parse(req.body),
      actor = subject(res);
    if (actor.role !== (input.kind === "verification" ? "investor" : "founder"))
      fail(403, "FORBIDDEN", "Upload kind unavailable for role");
    const file = req.file;
    if (!file) fail(422, "FILE_REQUIRED", "Provide a file");
    const max =
      input.kind === "logo"
        ? 3
        : input.kind === "video"
          ? env.MAX_UPLOAD_MB_VIDEO
          : env.MAX_UPLOAD_MB_DOC;
    if (file.size > max * 1048576)
      fail(413, "FILE_TOO_LARGE", "File exceeds size limit");
    let mime = (await fileTypeFromBuffer(file.buffer))?.mime as
      string | undefined;
    if (!mime && input.kind === "financials") {
      try {
        const csv = new TextDecoder("utf-8", { fatal: true }).decode(
          file.buffer,
        );
        if (
          !/[\u0000-\u0008<>]/u.test(csv) &&
          csv
            .trim()
            .split(/\r?\n/)
            .every((line) => line.includes(","))
        )
          mime = "text/csv";
      } catch {
        /* invalid UTF-8 */
      }
    }
    if (!mime || !allowed[input.kind].includes(mime))
      fail(422, "INVALID_FILE", "Unsupported file content");
    const key = randomUUID();
    await storage.put(key, file.buffer, mime);
    try {
      const row = await db.$transaction(async (tx) => {
        const record = await tx.file.create({
          data: {
            owner_user_id: actor.id,
            kind: input.kind,
            storage_key: key,
            url: "",
            mime,
            size_bytes: file.size,
          },
        });
        return tx.file.update({
          where: { id: record.id },
          data: { url: "/files/" + record.id },
          select: { id: true, url: true },
        });
      });
      res.status(201).json(row);
    } catch (err) {
      await storage.delete(key);
      throw err;
    }
  }),
);
async function readable(fileId: number, actor: { id: number; role: Role }) {
  const f = await db.file.findUnique({ where: { id: fileId } });
  if (!f) fail(404, "NOT_FOUND", "File unavailable");
  if (f.owner_user_id === actor.id || actor.role === "admin") return f;
  if (actor.role !== "investor" || f.kind === "verification")
    fail(403, "FORBIDDEN", "File unavailable");
  const field = {
    logo: "logo_url",
    deck: "deck_url",
    financials: "financials_url",
    video: "video_url",
  }[f.kind];
  const p = await db.founder.findFirst({
    where: { user_id: f.owner_user_id, [field]: f.url },
  });
  if (!p) fail(404, "NOT_FOUND", "File unavailable");
  await accessible(actor.id, p.id);
  return f;
}
files.post(
  "/presign",
  route(async (req, res) => {
    const input = z.object({ id }).strict().parse(req.body);
    const f = await readable(input.id, subject(res));
    if (env.STORAGE_PROVIDER !== "s3")
      fail(400, "LOCAL_STORAGE", "Use the authenticated file URL");
    res.json({
      url: await storage.getSignedUrl(f.storage_key),
      expires_in: 60,
    });
  }),
);
files.get(
  "/:id",
  route(async (req, res) => {
    const f = await readable(id.parse(req.params.id), subject(res));
    res.set("Cache-Control", "private, no-store");
    const url = await storage.getSignedUrl(f.storage_key);
    if (env.STORAGE_PROVIDER === "s3") return res.redirect(url);
    res.type(f.mime).sendFile(url);
  }),
);
files.delete(
  "/:id",
  route(async (req, res) => {
    const f = await db.file.findFirst({
      where: { id: id.parse(req.params.id), owner_user_id: subject(res).id },
    });
    if (!f) fail(404, "NOT_FOUND", "File unavailable");
    await db.file.delete({ where: { id: f.id } });
    await storage.delete(f.storage_key);
    res.json({ success: true });
  }),
);
