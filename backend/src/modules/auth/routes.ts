import { Router } from "express";
import type { Response } from "express";
import type { Prisma, Purpose } from "@prisma/client";
import { z } from "zod";
import bcrypt from "bcryptjs";
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import rateLimit from "express-rate-limit";
import { env } from "../../config/env.js";
import { db, sqlTable } from "../../lib/db.js";
import { clean, route, fail, subject } from "../../lib/http.js";
import { authenticate } from "../../middleware/auth.js";
import { issue, decode, digest } from "./tokens.js";
import { deliver } from "../../lib/mail.js";
import { logger } from "../../lib/logger.js";
export const auth = Router();
const email = z.string().trim().email().max(254).toLowerCase();
const password = z
  .string()
  .min(8)
  .max(72)
  .regex(/[A-Za-z]/)
  .regex(/\d/)
  .refine((s) => Buffer.byteLength(s) <= 72);
const contact = {
  id: true,
  name: true,
  email: true,
  phone: true,
  role: true,
  is_verified: true,
} as const;
const otpBody = z.object({ email, otp: z.string().regex(/^\d{6}$/) }).strict();
const refreshBody = z
  .object({ refresh_token: z.string().max(2048).optional() })
  .strict();
const otpHash = (uid: number, purpose: Purpose, code: string) =>
  createHmac("sha256", env.JWT_REFRESH_SECRET)
    .update([uid, purpose, code].join("/"))
    .digest("hex");
const loginLimit = rateLimit({
  windowMs: 900000,
  limit: 10,
  keyGenerator: (req) =>
    String(req.ip) +
    "/" +
    String(req.body?.email ?? "")
      .trim()
      .toLowerCase(),
  message: { error: { code: "RATE_LIMIT", message: "Try later", details: [] } },
});
const notifyCode = (to: string, purpose: Purpose, code: string) => {
  if (env.DEMO_OTP_ENABLED && purpose === "verify_email") {
    logger.info("demo OTP mode: email skipped");
    return;
  }
  deliver(
    to,
    purpose === "verify_email" ? "email_verification" : "password_reset",
    "Your code is " + code,
  );
};
const legacySeedEmails = new Set([
  "admin@fundlink.test",
  "ananya@agrisense.test",
  "rohan@paybridge.test",
  "sneha@eduspark.test",
  "imran@greencart.test",
  "vikram@orchidventures.test",
  "meera@himalayaangels.test",
  "arjun@nexuscorp.test",
]);

auth.get("/config", (_req, res) => {
  res.set("Cache-Control", "no-store").json({
    demo_otp_enabled: env.DEMO_OTP_ENABLED,
    demo_otp_code: env.DEMO_OTP_ENABLED ? env.DEMO_OTP_CODE : null,
  });
});
async function newCode(
  tx: Prisma.TransactionClient,
  uid: number,
  purpose: Purpose,
) {
  // Reserve the public demo code so a generated OTP cannot collide with it.
  const reserved = Number(env.DEMO_OTP_CODE);
  const draw = randomInt(0, 999999);
  const code = String(draw + Number(draw >= reserved)).padStart(6, "0");
  await tx.otp.updateMany({
    where: { user_id: uid, purpose, consumed_at: null },
    data: { consumed_at: new Date() },
  });
  await tx.otp.create({
    data: {
      user_id: uid,
      purpose,
      code_hash: otpHash(uid, purpose, code),
      expires_at: new Date(Date.now() + 60000 * env.OTP_TTL_MINUTES),
    },
  });
  return code;
}
auth.post(
  "/signup",
  route(async (req, res) => {
    const input = z
      .object({
        email,
        password,
        role: z.enum(["founder", "investor"]),
        name: clean(100),
        phone: z
          .string()
          .regex(/^\+?[\d ()-]{7,20}$/)
          .optional(),
      })
      .strict()
      .parse(req.body);
    const hash = await bcrypt.hash(input.password, env.BCRYPT_OR_ARGON_COST);
    const { user, code } = await db.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: {
          email: input.email,
          password_hash: hash,
          name: input.name,
          role: input.role,
          phone: input.phone,
        },
        select: contact,
      });
      return { user, code: await newCode(tx, user.id, "verify_email") };
    });
    notifyCode(user.email, "verify_email", code);
    res.status(201).json({ user });
  }),
);
for (const [path, purpose] of [
  ["/resend-otp", "verify_email"],
  ["/forgot-password", "reset_password"],
] as const) {
  auth.post(
    path,
    loginLimit,
    route(async (req, res) => {
      const input = z.object({ email }).strict().parse(req.body);
      const user = await db.user.findUnique({ where: { email: input.email } });
      if (
        user?.is_active &&
        (purpose === "reset_password" || !user.is_verified)
      ) {
        const code = await db.$transaction(async (tx) => {
          await tx.$queryRaw`SELECT id FROM ${sqlTable("users")} WHERE id=${user.id} FOR UPDATE`;
          if (
            await tx.otp.count({
              where: {
                user_id: user.id,
                purpose,
                created_at: { gt: new Date(Date.now() - 60000) },
              },
            })
          )
            return null;
          return newCode(tx, user.id, purpose);
        });
        if (code) notifyCode(user.email, purpose, code);
      }
      res.json({ message: "If eligible, a code will be sent" });
    }),
  );
}
for (const [path, purpose] of [
  ["/verify", "verify_email"],
  ["/reset-password", "reset_password"],
] as const) {
  auth.post(
    path,
    loginLimit,
    route(async (req, res) => {
      const input = (
        purpose === "reset_password" ? otpBody.extend({ password }) : otpBody
      ).parse(req.body);
      const ok = await db.$transaction(async (tx) => {
        const [user] = await tx.$queryRaw<
          { id: number; role: string; is_verified: boolean }[]
        >`SELECT id, role::text AS role, is_verified FROM ${sqlTable("users")} WHERE email=${input.email} AND is_active FOR UPDATE`;
        if (!user) return false;
        const otp = await tx.otp.findFirst({
          where: {
            user_id: user.id,
            purpose,
            consumed_at: null,
            expires_at: { gt: new Date() },
            attempts: { lt: env.OTP_MAX_ATTEMPTS },
          },
          orderBy: { id: "desc" },
        });
        if (!otp) return false;
        const validCode =
          input.otp === env.DEMO_OTP_CODE
            ? env.DEMO_OTP_ENABLED &&
              purpose === "verify_email" &&
              !user.is_verified &&
              user.role !== "admin" &&
              input.email !== env.ADMIN_EMAIL?.toLowerCase() &&
              !/^(founder|investor)\d+@fledge\.example$/.test(input.email) &&
              !legacySeedEmails.has(input.email)
            : timingSafeEqual(
                Buffer.from(otp.code_hash),
                Buffer.from(otpHash(user.id, purpose, input.otp)),
              );
        if (!validCode) {
          await tx.otp.update({
            where: { id: otp.id },
            data: { attempts: { increment: 1 } },
          });
          return false;
        }
        await tx.otp.update({
          where: { id: otp.id },
          data: { consumed_at: new Date() },
        });
        if ("password" in input && typeof input.password === "string") {
          await tx.user.update({
            where: { id: user.id },
            data: {
              password_hash: await bcrypt.hash(
                input.password,
                env.BCRYPT_OR_ARGON_COST,
              ),
              failures: 0,
              locked_until: null,
            },
          });
          await tx.refresh.updateMany({
            where: { user_id: user.id, revoked_at: null },
            data: { revoked_at: new Date() },
          });
        } else
          await tx.user.update({
            where: { id: user.id },
            data: { is_verified: true },
          });
        return true;
      });
      if (!ok) fail(400, "INVALID_OTP", "Invalid or expired code");
      res.json({ success: true });
    }),
  );
}
async function tokens(tx: Prisma.TransactionClient, id: number) {
  const access = issue(id, "access"),
    refresh = issue(id, "refresh");
  await tx.refresh.create({
    data: {
      user_id: id,
      token_hash: digest(refresh.token),
      expires_at: refresh.expires_at,
    },
  });
  return { access_token: access.token, refresh_token: refresh.token };
}
function respond(res: Response, pair: Awaited<ReturnType<typeof tokens>>) {
  if (env.COOKIE_MODE) {
    for (const [key, value] of Object.entries(pair))
      res.cookie(key, value, {
        httpOnly: true,
        secure: env.NODE_ENV === "production",
        sameSite: "strict",
      });
    res.json({ success: true });
  } else res.json(pair);
}
const dummyHash = bcrypt.hashSync(
  "unused timing comparison",
  env.BCRYPT_OR_ARGON_COST,
);
auth.post(
  "/login",
  loginLimit,
  route(async (req, res) => {
    const input = z
      .object({ email, password: z.string().max(200) })
      .strict()
      .parse(req.body);
    const user = await db.user.findUnique({ where: { email: input.email } });
    const matches = await bcrypt.compare(
      input.password,
      user?.password_hash ?? dummyHash,
    );
    if (
      !user?.is_active ||
      !matches ||
      (user.locked_until && user.locked_until > new Date())
    ) {
      if (user && !matches) {
        const updated = await db.user.update({
          where: { id: user.id },
          data: { failures: { increment: 1 } },
        });
        if (updated.failures >= 10)
          await db.user.update({
            where: { id: user.id },
            data: { locked_until: new Date(Date.now() + 900000), failures: 0 },
          });
      }
      fail(401, "INVALID_CREDENTIALS", "Invalid credentials");
    }
    respond(
      res,
      await db.$transaction(async (tx) => {
        await tx.user.update({
          where: { id: user.id },
          data: { last_login_at: new Date(), failures: 0, locked_until: null },
        });
        return tokens(tx, user.id);
      }),
    );
  }),
);
auth.post(
  "/refresh",
  route(async (req, res) => {
    const token =
      refreshBody.parse(req.body ?? {}).refresh_token ??
      (env.COOKIE_MODE ? req.cookies?.refresh_token : null);
    if (typeof token !== "string")
      fail(401, "INVALID_TOKEN", "Refresh token required");
    const id = decode(token, "refresh");
    respond(
      res,
      await db.$transaction(async (tx) => {
        const used = await tx.refresh.updateMany({
          where: {
            user_id: id,
            token_hash: digest(token),
            expires_at: { gt: new Date() },
            revoked_at: null,
            user: { is_active: true, is_verified: true },
          },
          data: { revoked_at: new Date() },
        });
        if (!used.count)
          fail(401, "INVALID_TOKEN", "Refresh token unavailable");
        return tokens(tx, id);
      }),
    );
  }),
);
auth.post(
  "/logout",
  route(async (req, res) => {
    const token =
      refreshBody.parse(req.body ?? {}).refresh_token ??
      (env.COOKIE_MODE ? req.cookies?.refresh_token : null);
    if (typeof token === "string")
      await db.refresh.updateMany({
        where: { token_hash: digest(token), revoked_at: null },
        data: { revoked_at: new Date() },
      });
    res
      .clearCookie("refresh_token")
      .clearCookie("access_token")
      .json({ success: true });
  }),
);
auth.get(
  "/me",
  authenticate,
  route(async (_req, res) =>
    res.json(
      await db.user.findUniqueOrThrow({
        where: { id: subject(res).id },
        select: contact,
      }),
    ),
  ),
);
auth.patch(
  "/me",
  authenticate,
  route(async (req, res) => {
    const data = z
      .object({
        name: clean(100).optional(),
        phone: z
          .string()
          .regex(/^\+?[\d ()-]{7,20}$/)
          .optional()
          .nullable(),
      })
      .strict()
      .parse(req.body);
    res.json(
      await db.user.update({
        where: { id: subject(res).id },
        data,
        select: contact,
      }),
    );
  }),
);
auth.post(
  "/change-password",
  authenticate,
  route(async (req, res) => {
    const { current_password, new_password } = z
      .object({
        current_password: z.string().max(200),
        new_password: password,
      })
      .strict()
      .parse(req.body);
    const uid = subject(res).id;
    await db.$transaction(async (tx) => {
      const user = await tx.user.findUniqueOrThrow({ where: { id: uid } });
      if (!(await bcrypt.compare(current_password, user.password_hash)))
        fail(400, "INVALID_PASSWORD", "Current password is incorrect");
      await tx.user.update({
        where: { id: uid },
        data: {
          password_hash: await bcrypt.hash(
            new_password,
            env.BCRYPT_OR_ARGON_COST,
          ),
          failures: 0,
          locked_until: null,
        },
      });
      await tx.refresh.updateMany({
        where: { user_id: uid, revoked_at: null },
        data: { revoked_at: new Date() },
      });
    });
    res.json({ success: true });
  }),
);
