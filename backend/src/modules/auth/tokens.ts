import jwt from "jsonwebtoken";
import { createHash, randomUUID } from "node:crypto";
import { env } from "../../config/env.js";
import { fail } from "../../lib/http.js";
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export function issue(id: number, kind: "access" | "refresh") {
  const ttl = kind === "access" ? env.JWT_ACCESS_TTL : env.JWT_REFRESH_TTL;
  const seconds =
    Number(ttl.slice(0, -1)) *
    ({ s: 1, m: 60, h: 3600, d: 86400 }[ttl.slice(-1)] ?? 1);
  return {
    token: jwt.sign(
      { kind },
      kind === "access" ? env.JWT_ACCESS_SECRET : env.JWT_REFRESH_SECRET,
      {
        subject: String(id),
        issuer: "fledge",
        algorithm: "HS256",
        jwtid: randomUUID(),
        expiresIn: seconds,
      },
    ),
    expires_at: new Date(Date.now() + seconds * 1000),
  };
}
export function decode(token: string, kind: "access" | "refresh") {
  try {
    const p = jwt.verify(
      token,
      kind === "access" ? env.JWT_ACCESS_SECRET : env.JWT_REFRESH_SECRET,
      { issuer: "fledge", algorithms: ["HS256"] },
    );
    if (
      typeof p === "object" &&
      p.kind === kind &&
      p.sub &&
      /^\d+$/.test(p.sub)
    )
      return Number(p.sub);
  } catch {
    /* Invalid or expired token */
  }
  return fail(401, "INVALID_TOKEN", "A valid session is required");
}
