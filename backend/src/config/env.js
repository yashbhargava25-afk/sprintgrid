const { z } = require("zod");

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(8000),
  LOG_LEVEL: z.string().default("info"),
  MONGO_URI: z.string().optional(),
  JWT_ACCESS_SECRET: z
    .string()
    .min(16)
    .default("dev-access-secret-change-in-production-32chars"),
  JWT_REFRESH_SECRET: z
    .string()
    .min(16)
    .default("dev-refresh-secret-change-in-production-32chars"),
  JWT_ACCESS_EXPIRES_IN: z.string().default("15m"),
  JWT_REFRESH_EXPIRES_IN: z.string().default("7d"),
  CLIENT_URL: z.string().default("http://localhost:5173"),
  CRON_SECRET: z.string().optional(),
  SLA_CRON_SCHEDULE: z.string().default("0 * * * *"),
  AUTO_SEED: z.string().default("false"),
});

const getEnv = () => {
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    console.error("Invalid environment configuration:", parsed.error.flatten().fieldErrors);
    throw new Error("Invalid environment configuration");
  }
  const env = parsed.data;
  if (env.NODE_ENV === "production") {
    if (
      env.JWT_ACCESS_SECRET.startsWith("dev-") ||
      env.JWT_REFRESH_SECRET.startsWith("dev-")
    ) {
      throw new Error("Production JWT secrets must be explicitly configured");
    }
  }
  return env;
};

module.exports = { getEnv };
