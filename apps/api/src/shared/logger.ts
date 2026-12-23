import pino from "pino";
import type { AppEnv } from "../config/env.js";

export function createLogger(env: Pick<AppEnv, "LOG_LEVEL" | "NODE_ENV">) {
  return pino({
    level: env.NODE_ENV === "test" ? "silent" : env.LOG_LEVEL,
    redact: {
      paths: [
        "req.headers.authorization",
        "req.headers.cookie",
        "res.headers['set-cookie']",
        "*.apiKey",
        "*.ephemeralToken",
        "*.wsEndpoint",
        "*.OPENAI_API_KEY",
        "*.GEMINI_API_KEY",
        "*.DATABASE_URL",
      ],
      censor: "[REDACTED]",
    },
    base: {
      service: "ai-interviewer-api",
      env: env.NODE_ENV,
    },
  });
}

export type AppLogger = ReturnType<typeof createLogger>;
