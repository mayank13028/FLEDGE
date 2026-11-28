import cron from "node-cron";
import { expireSubscriptions } from "./modules/payments/service.js";
import { startWorker } from "./jobs/worker.js";
import { setTimeout as delay } from "node:timers/promises";
import { env } from "./config/env.js";
import { db } from "./lib/db.js";
import { logger } from "./lib/logger.js";
import { app } from "./app.js";

if (env.DEMO_OTP_ENABLED) {
  logger.warn(
    "DEMO OTP MODE IS ON: fixed verification code accepted. Do not use with real users.",
  );
}

for (let attempt = 1; ; attempt++) {
  try {
    await db.$connect();
    break;
  } catch {
    if (attempt >= 6)
      throw new Error("PostgreSQL unavailable after six attempts");
    await delay(1000 * attempt);
  }
}
const expiry = cron.schedule("0 * * * *", () => {
  void expireSubscriptions().catch(() => logger.error("Expiry job failed"));
});
const stopWorker = startWorker();
const server = app.listen(env.PORT, () =>
  logger.info({ port: env.PORT }, "listening"),
);
for (const signal of ["SIGTERM", "SIGINT"])
  process.once(signal, () => {
    expiry.stop();
    stopWorker();
    server.close(async () => {
      await db.$disconnect();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 15000).unref();
  });
