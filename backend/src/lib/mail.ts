import nodemailer from "nodemailer";
import { env } from "../config/env.js";
import { logger } from "./logger.js";
const transport = env.EMAIL_MOCK
  ? null
  : nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: { user: env.SMTP_USER, pass: env.SMTP_PASS },
    });
export const testMailbox = new Map<string, string>();
export async function mail(to: string, type: string, message: string) {
  if (!transport) {
    if (env.NODE_ENV === "test") testMailbox.set(to, message);
    else if (env.NODE_ENV === "development")
      console.info("[dev mailbox]", type, message);
    return;
  }
  const escaped = message.replace(
    /[&<>"]/g,
    (ch) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch] ?? "",
  );
  await transport.sendMail({
    from: env.EMAIL_FROM,
    to,
    subject: "Fledge · " + type.replaceAll("_", " "),
    text: message,
    html: "<p>" + escaped + "</p>",
  });
}
export function deliver(to: string, type: string, message: string) {
  void mail(to, type, message).catch(() =>
    logger.warn({ type }, "Email delivery failed"),
  );
}
