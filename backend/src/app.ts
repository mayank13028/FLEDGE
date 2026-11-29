import { founderSpotlight, publicSpotlight } from "./modules/startups/spotlight.js";
﻿import { validateEnvelope } from "./middleware/validate.js";
import { resolve } from "node:path";
import { MulterError } from "multer";
import { admin, reports } from "./modules/admin/routes.js";
import {
  founderDashboard,
  investorDashboard,
} from "./modules/investor/dashboards.js";
import {
  founderInterests,
  investorInterests,
  startupInterest,
} from "./modules/interests/routes.js";
import { notifications } from "./modules/notifications/routes.js";
import {
  subscriptions,
  payments,
  plans,
  webhook,
} from "./modules/payments/routes.js";
import { startups, preview } from "./modules/startups/routes.js";
import { investor } from "./modules/investor/routes.js";
import { files } from "./modules/files/routes.js";
import { founder } from "./modules/founder/routes.js";
import { authenticate, verified, requireRole } from "./middleware/auth.js";
import cookieParser from "cookie-parser";
import { auth } from "./modules/auth/routes.js";
import { wireError } from "./lib/http.js";
import express, { type ErrorRequestHandler } from "express";
import helmet from "helmet";
import cors from "cors";
import hpp from "hpp";
import { randomUUID } from "node:crypto";
import { env } from "./config/env.js";
import { db } from "./lib/db.js";
import { logger } from "./lib/logger.js";

export const app = express();
app.disable("x-powered-by");
app.use(
  helmet(),
  cors({ origin: env.CORS_ORIGINS, credentials: env.COOKIE_MODE }),
);
app.use((req, res, next) => {
  const requestId = randomUUID();
  res.setHeader("X-Request-Id", requestId);
  res.on("finish", () =>
    logger.info(
      { requestId, method: req.method, status: res.statusCode },
      "request",
    ),
  );
  next();
});
app.post(
  "/payments/webhook",
  express.raw({ type: "application/json", limit: "256kb" }),
  webhook,
);
app.use(
  express.json({ limit: "256kb" }),
  hpp({ whitelist: ["sector", "stage"] }),
);
app.use(cookieParser(), validateEnvelope);
app.get("/docs/openapi.yaml", (_req, res) =>
  res.sendFile(resolve("docs/openapi.yaml")),
);
app.set("json replacer", (_key: string, value: unknown) =>
  typeof value === "bigint" ? Number(value) : value,
);
app.get("/plans", plans);
app.use("/admin", authenticate, verified, requireRole("admin"), admin);
app.use("/reports", authenticate, verified, reports);
app.get(
  "/founder/dashboard",
  authenticate,
  verified,
  requireRole("founder"),
  founderDashboard,
);
app.get(
  "/investor/dashboard",
  authenticate,
  verified,
  requireRole("investor"),
  investorDashboard,
);
app.use("/notifications", authenticate, verified, notifications);
app.use(
  "/subscriptions",
  authenticate,
  verified,
  requireRole("investor"),
  subscriptions,
);
app.use("/payments", authenticate, verified, requireRole("investor"), payments);
app.use("/auth", auth);
app.get("/startups/preview", preview);
app.get("/startups/spotlight", publicSpotlight);
app.use(
  "/startups",
  authenticate,
  verified,
  requireRole("investor"),
  startupInterest,
  startups,
);
app.use(
  "/investor",
  authenticate,
  verified,
  requireRole("investor"),
  investorInterests,
  investor,
);
app.use("/files", authenticate, verified, files);
app.use(
  "/founder",
  authenticate,
  verified,
  requireRole("founder"),
  founderInterests,
  founderSpotlight,
  founder,
);
app.get("/", (_req, res) =>
  res.json({
    name: "Fledge API",
    version: "0.1.0",
    docs: "/docs/openapi.yaml",
  }),
);
app.get("/health", (_req, res) => res.json({ status: "ok" }));
app.get("/health/ready", async (_req, res) => {
  try {
    await db.founder.findFirst({ select: { current_ai_evaluation_id: true } });
    res.json({ status: "ready" });
  } catch {
    res
      .status(503)
      .json({
        error: {
          code: "DATABASE_UNAVAILABLE",
          message: "Database unavailable",
          details: [],
        },
      });
  }
});
app.use((_req, res) =>
  res
    .status(404)
    .json({
      error: { code: "NOT_FOUND", message: "Route not found", details: [] },
    }),
);
const handleError: ErrorRequestHandler = (err, _req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof MulterError) {
    const size = err.code === "LIMIT_FILE_SIZE";
    res
      .status(size ? 413 : 422)
      .json({ error: { code: err.code, message: err.message, details: [] } });
    return;
  }
  const known = wireError(err);
  if (known) {
    res
      .status(known.status)
      .json({
        error: {
          code: known.code,
          message: known.message,
          details: known.details,
        },
      });
    return;
  }
  const status = err.status === 413 ? 413 : err.status === 400 ? 400 : 500;
  res
    .status(status)
    .json({
      error: {
        code:
          status === 413
            ? "BODY_TOO_LARGE"
            : status === 400
              ? "INVALID_REQUEST"
              : "INTERNAL_ERROR",
        message:
          status === 500 ? "Unexpected server error" : "Invalid request body",
        details: [],
      },
    });
};
app.use(handleError);
