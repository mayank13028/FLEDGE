import type { Request, Response, NextFunction, RequestHandler } from "express";
import type { Role } from "@prisma/client";
import { z } from "zod";
import sanitizeHtml from "sanitize-html";
export class Failure extends Error {
  constructor(
    public status: number,
    public code: string,
    message: string,
    public details: unknown[] = [],
  ) {
    super(message);
  }
}
export function fail(
  status: number,
  code: string,
  message: string,
  details: unknown[] = [],
): never {
  throw new Failure(status, code, message, details);
}
export const route =
  (
    handler: (
      req: Request,
      res: Response,
      next: NextFunction,
    ) => Promise<unknown>,
  ): RequestHandler =>
  (req, res, next) => {
    handler(req, res, next).catch(next);
  };
export const subject = (res: Response) =>
  res.locals.actor as { id: number; role: Role; is_verified: boolean };
export const clean = (max = 4000) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((s) =>
      sanitizeHtml(s, { allowedTags: [], allowedAttributes: {} })
        .replace(/[\u0000-\u001f\u007f]/gu, " ")
        .trim(),
    )
    .pipe(z.string().min(1));
export const https = z
  .string()
  .url()
  .max(2048)
  .regex(/^https:\/\//);
export const id = z.coerce.number().int().positive().max(2147483647);
export const pageFields = {
  page: id.default(1),
  limit: id.max(100).default(20),
};
export const paging = (p: { page: number; limit: number }) => ({
  skip: (p.page - 1) * p.limit,
  take: p.limit,
});
export const paged = <T>(
  data: T[],
  total: number,
  p: { page: number; limit: number },
) => ({
  data,
  meta: {
    page: p.page,
    limit: p.limit,
    total,
    totalPages: Math.ceil(total / p.limit),
  },
});
export const empty = z.object({}).strict();
export function wireError(err: unknown) {
  if (err instanceof Failure) return err;
  if (err instanceof z.ZodError)
    return new Failure(
      422,
      "VALIDATION_ERROR",
      "Check the submitted fields",
      err.issues.map(({ path, message }) => ({ path, message })),
    );
  if (err && typeof err === "object" && "code" in err && err.code === "P2002")
    return new Failure(409, "CONFLICT", "A matching record already exists");
  if (
    err &&
    typeof err === "object" &&
    "code" in err &&
    ["P2003", "P2025"].includes(String(err.code))
  )
    return new Failure(404, "NOT_FOUND", "Referenced resource unavailable");
  return null;
}
