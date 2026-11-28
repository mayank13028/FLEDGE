import { empty } from "../lib/http.js";
import type { RequestHandler } from "express";
const withQuery = new Set([
  "/startups",
  "/founder/ai-evaluation/history",
  "/founder/interests",
  "/founder/connections",
  "/investor/interests",
  "/investor/connections",
  "/investor/saved",
  "/investor/recently-viewed",
  "/investor/recommendations",
  "/notifications",
  "/subscriptions/history",
  "/reports/mine",
  "/admin/investors",
  "/admin/investors/pending",
  "/admin/startups",
  "/admin/startups/flagged",
  "/admin/users",
  "/admin/subscriptions",
  "/admin/payments",
  "/admin/reports",
  "/admin/audit-logs",
]);
const withoutBody =
  /^\/(?:founder\/profile\/submit|founder\/interests\/\d+\/(?:accept|decline)|subscriptions\/cancel|notifications\/(?:read-all|\d+\/read)|startups\/\d+\/save|admin\/(?:users\/\d+\/(?:activate|deactivate)|investors\/\d+\/approve|startups\/\d+\/(?:re-evaluate|flag|unflag)))$/;
export const validateEnvelope: RequestHandler = (req, _res, next) => {
  const path = req.path.replace(/\/$/, "").toLowerCase();
  if (req.method !== "GET" || !withQuery.has(path)) empty.parse(req.query);
  if (["GET", "DELETE"].includes(req.method) || withoutBody.test(path))
    empty.parse(req.body ?? {});
  next();
};
