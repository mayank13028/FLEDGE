import { Router } from "express";
import { z } from "zod";
import { route, subject, clean, fail, pageFields } from "../../lib/http.js";
import { db } from "../../lib/db.js";
import { discover, filters } from "../startups/discovery.js";
export const investor = Router();
const profileBody = z
  .object({
    organisation_name: clean(160),
    org_type: z.enum(["vc", "angel", "corporate", "government", "other"]),
    contact_person: clean(100),
    interested_sectors: z.array(clean(80)).max(50),
    preferred_stages: z.array(z.enum(["idea", "mvp", "revenue"])).max(3),
  })
  .partial()
  .strict();
const fields = {
  id: true,
  organisation_name: true,
  org_type: true,
  contact_person: true,
  interested_sectors: true,
  preferred_stages: true,
  verification_status: true,
  proof_url: true,
} as const;
const save = route(async (req, res) => {
  const data = profileBody.parse(req.body),
    user_id = subject(res).id;
  const old = await db.investor.findUnique({ where: { user_id } });
  const changed =
    (data.organisation_name !== undefined &&
      data.organisation_name !== old?.organisation_name) ||
    (data.org_type !== undefined && data.org_type !== old?.org_type);
  res.json(
    await db.investor.upsert({
      where: { user_id },
      create: { user_id, ...data },
      update: {
        ...data,
        ...(changed ? { verification_status: "pending", proof_url: null } : {}),
      },
      select: fields,
    }),
  );
});
investor.get(
  "/profile",
  route(async (_req, res) => {
    const user_id = subject(res).id;
    const profile = await db.investor.findUnique({ where: { user_id }, select: fields });
    if (!profile) fail(404, "NOT_FOUND", "Create an investor profile first");
    res.json(profile);
  }),
);
investor.post("/profile", save);
investor.put("/profile", save);
investor.post(
  "/verification",
  route(async (req, res) => {
    const { proof_url } = z
        .object({ proof_url: z.string().regex(/^\/files\/[1-9]\d*$/) })
        .strict()
        .parse(req.body),
      user_id = subject(res).id;
    if (
      !(await db.file.count({
        where: { url: proof_url, owner_user_id: user_id, kind: "verification" },
      }))
    )
      fail(422, "INVALID_PROOF", "Upload an organisation proof first");
    res.json(
      await db.investor.upsert({
        where: { user_id },
        create: { user_id, proof_url },
        update: { proof_url, verification_status: "pending" },
        select: fields,
      }),
    );
  }),
);
for (const [path, mode] of [
  ["/saved", "saved"],
  ["/recently-viewed", "recent"],
  ["/recommendations", "recommend"],
] as const)
  investor.get(
    path,
    route(async (req, res) => {
      const page = z.object(pageFields).strict().parse(req.query);
      res.json(await discover(subject(res).id, filters.parse(page), mode));
    }),
  );
