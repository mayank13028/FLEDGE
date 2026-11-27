import type { Role } from "@prisma/client";
import { db } from "../lib/db.js";
import { fail, route, subject } from "../lib/http.js";
import { decode } from "../modules/auth/tokens.js";
import { env } from "../config/env.js";
export const authenticate = route(async (req, res, next) => {
  const token =
    req.headers.authorization?.match(/^Bearer (\S+)$/i)?.[1] ??
    (env.COOKIE_MODE ? req.cookies?.access_token : undefined);
  if (typeof token !== "string")
    fail(401, "AUTH_REQUIRED", "Sign in to continue");
  const actor = await db.user.findUnique({
    where: { id: decode(token, "access") },
    select: { id: true, role: true, is_active: true, is_verified: true },
  });
  if (!actor?.is_active) fail(401, "INVALID_SESSION", "Session unavailable");
  res.locals.actor = actor;
  next();
});
export const verified = route(async (_req, res, next) => {
  if (!subject(res).is_verified)
    fail(403, "EMAIL_NOT_VERIFIED", "Verify your email");
  next();
});
export const requireRole = (...roles: Role[]) =>
  route(async (_req, res, next) => {
    if (!roles.includes(subject(res).role))
      fail(403, "FORBIDDEN", "Role does not permit this action");
    next();
  });
