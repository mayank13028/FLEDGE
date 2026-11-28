import "dotenv/config";
import { z } from "zod";

const flag = (fallback: boolean) =>
  z
    .enum(["true", "false"])
    .default(String(fallback) as "true" | "false")
    .transform((value) => value === "true");
const integer = (fallback: number, min = 1, max = Number.MAX_SAFE_INTEGER) =>
  z.coerce.number().int().min(min).max(max).default(fallback);
const secret = z
  .string()
  .min(32)
  .refine((value) => !value.startsWith("__"), "Replace the placeholder");
const config = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    PORT: integer(8080, 1, 65535),
    APP_BASE_URL: z.string().url().default("http://localhost:8080"),
    FRONTEND_URL: z.string().url().default("http://localhost:3000"),
    CORS_ORIGINS: z
      .string()
      .default("http://localhost:3000")
      .transform((value) =>
        value.split(",").map((s) => z.string().url().parse(s.trim())),
      ),
    LOG_LEVEL: z
      .enum(["trace", "debug", "info", "warn", "error", "fatal", "silent"])
      .default("info"),
    DATABASE_URL: z
      .string()
      .url()
      .regex(/^postgres(?:ql)?:\/\//),
    JWT_ACCESS_SECRET: secret,
    JWT_REFRESH_SECRET: secret,
    JWT_ACCESS_TTL: z
      .string()
      .regex(/^\d+[smhd]$/)
      .default("15m"),
    JWT_REFRESH_TTL: z
      .string()
      .regex(/^\d+[smhd]$/)
      .default("7d"),
    COOKIE_MODE: flag(false),
    OTP_TTL_MINUTES: integer(10),
    OTP_MAX_ATTEMPTS: integer(5),
    DEMO_OTP_ENABLED: flag(false),
    DEMO_OTP_CODE: z.string().regex(/^[0-9]{6}$/).default("123456"),
    BCRYPT_OR_ARGON_COST: integer(12, 12, 16),
    ADMIN_EMAIL: z.string().email().optional(),
    ADMIN_PASSWORD: z.string().optional(),
    AI_MODULE_URL: z.union([z.literal(""), z.string().url()]).default(""),
    AI_MODULE_API_KEY: z.string().optional(),
    AI_MOCK: flag(true),
    AI_RECOMMEND: flag(false),
    AI_TIPS: flag(false),
    AI_TIMEOUT_MS: integer(60000),
    AI_MAX_RETRIES: integer(2, 0, 5),
    PREMIUM_THRESHOLD: z.coerce.number().min(0).max(100).default(70),
    RUBRIC_VERSION: z.string().default("v1"),
    AI_CONSISTENCY_RUNS: integer(1, 1, 9),
    AI_CONSISTENCY_MAX_SPREAD: integer(8, 0, 100),
    RAZORPAY_KEY_ID: z.string().optional(),
    RAZORPAY_KEY_SECRET: z.string().optional(),
    RAZORPAY_WEBHOOK_SECRET: z.string().optional(),
    PLAN_MONTHLY_PRICE_INR: integer(999),
    PLAN_ANNUAL_PRICE_INR: integer(9999),
    PAYMENT_MOCK: flag(true),
    SMTP_HOST: z.string().optional(),
    SMTP_PORT: integer(587, 1, 65535),
    SMTP_USER: z.string().optional(),
    SMTP_PASS: z.string().optional(),
    EMAIL_FROM: z.string().default("Platform <no-reply@example.com>"),
    EMAIL_MOCK: flag(true),
    STORAGE_PROVIDER: z.enum(["local", "s3"]).default("local"),
    LOCAL_UPLOAD_DIR: z.string().default("./uploads"),
    S3_ENDPOINT: z.string().optional(),
    S3_REGION: z.string().default("auto"),
    S3_BUCKET: z.string().optional(),
    S3_ACCESS_KEY_ID: z.string().optional(),
    S3_SECRET_ACCESS_KEY: z.string().optional(),
    S3_PUBLIC_BASE_URL: z.string().optional(),
    MAX_UPLOAD_MB_DOC: integer(15),
    MAX_UPLOAD_MB_VIDEO: integer(200),
    GOOGLE_CLIENT_ID: z.string().optional(),
    SENTRY_DSN: z.string().optional(),
  })
  .superRefine((v, ctx) => {
    const requireKeys = (keys: (keyof typeof v)[]) => {
      for (const key of keys)
        if (!v[key])
          ctx.addIssue({
            code: "custom",
            path: [key],
            message: "Required for the selected provider",
          });
    };
    if (v.JWT_ACCESS_SECRET === v.JWT_REFRESH_SECRET)
      ctx.addIssue({
        code: "custom",
        path: ["JWT_REFRESH_SECRET"],
        message: "Must differ from the access secret",
      });
    if (!v.PAYMENT_MOCK) {
      requireKeys([
        "RAZORPAY_KEY_ID",
        "RAZORPAY_KEY_SECRET",
        "RAZORPAY_WEBHOOK_SECRET",
      ]);
      if (
        !/^rzp_test_(?!x+$)[A-Za-z0-9]+$/.test(v.RAZORPAY_KEY_ID ?? "") ||
        v.RAZORPAY_KEY_SECRET === "xxxxx" ||
        v.RAZORPAY_WEBHOOK_SECRET === "xxxxx"
      )
        ctx.addIssue({
          code: "custom",
          path: ["RAZORPAY_KEY_ID"],
          message: "Provide test-mode credentials and a webhook secret",
        });
    }
    if (!v.EMAIL_MOCK) requireKeys(["SMTP_HOST", "SMTP_USER", "SMTP_PASS"]);
    if (!v.AI_MOCK && v.AI_MODULE_URL) requireKeys(["AI_MODULE_API_KEY"]);
    if (v.STORAGE_PROVIDER === "s3")
      requireKeys(["S3_BUCKET", "S3_ACCESS_KEY_ID", "S3_SECRET_ACCESS_KEY"]);
  });
export const env = config.parse(process.env);
