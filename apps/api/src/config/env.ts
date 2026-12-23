import "dotenv/config";
import { z } from "zod";

const BooleanFromEnvSchema = z
  .enum(["true", "false", "1", "0"])
  .transform((value) => value === "true" || value === "1");

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().min(1).max(65535).default(4000),
  LOG_LEVEL: z.enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"]).default("info"),
  CORS_ORIGIN: z.string().min(1).default("http://localhost:3000"),
  MOCK_MODE: BooleanFromEnvSchema.default("true"),
  DATABASE_URL: z.string().optional(),
  VOICE_PROVIDER: z.enum(["mock", "gemini", "openai"]).default("mock"),
  EVALUATION_PROVIDER: z.enum(["mock", "gemini", "openai"]).default("mock"),
  GEMINI_API_KEY: z.string().optional(),
  GEMINI_LIVE_MODEL: z
    .string()
    .min(1)
    .default("models/gemini-2.5-flash-native-audio-preview-09-2025"),
  GEMINI_EVAL_MODEL: z.string().min(1).default("gemini-2.5-flash"),
  GEMINI_VOICE_NAME: z.string().min(1).default("Puck"),
  OPENAI_API_KEY: z.string().optional(),
  MAX_INTERVIEW_DURATION_MINUTES: z.coerce.number().int().min(5).max(180).default(60),
  RATE_LIMIT_MAX_REQUESTS: z.coerce.number().int().min(10).max(10000).default(120),
});

export type AppEnv = z.infer<typeof EnvSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): AppEnv {
  const parsed = EnvSchema.safeParse(source);
  if (!parsed.success) {
    const formatted = parsed.error.issues
      .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid environment configuration: ${formatted}`);
  }
  return parsed.data;
}
