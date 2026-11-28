import "dotenv/config";
const database = process.env.DATABASE_URL;
if (!database || !new URL(database).pathname.endsWith("_test"))
  throw new Error(
    "Integration tests require a dedicated DATABASE_URL ending in _test",
  );
Object.assign(process.env, {
  NODE_ENV: "test",
  EMAIL_MOCK: "true",
  AI_MOCK: "true",
  PAYMENT_MOCK: "true",
  STORAGE_PROVIDER: "local",
  COOKIE_MODE: "false",
  DEMO_OTP_ENABLED: "false",
});
