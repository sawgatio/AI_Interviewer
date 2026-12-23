import { randomUUID } from "node:crypto";
import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import type { HealthResponse } from "@ai-interviewer/contracts";
import type { AppEnv } from "./config/env.js";
import { createErrorHandler, notFoundHandler } from "./middleware/error-handler.js";
import { createLogger, type AppLogger } from "./shared/logger.js";

export interface CreateAppOptions {
  env: AppEnv;
  logger?: AppLogger;
}

export function createApp({ env, logger = createLogger(env) }: CreateAppOptions): Express {
  const app = express();

  app.disable("x-powered-by");
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(",").map((origin) => origin.trim()),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "1mb" }));
  app.use(
    pinoHttp({
      logger,
      genReqId: (req) => {
        const header = req.headers["x-request-id"];
        return typeof header === "string" && header.length > 0 ? header : randomUUID();
      },
    }),
  );

  app.get("/health", (_req, res) => {
    const body: HealthResponse = {
      status: "ok",
      service: "ai-interviewer-api",
      mockMode: env.MOCK_MODE,
      database: "skipped",
      timestamp: new Date().toISOString(),
    };
    res.status(200).json(body);
  });

  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));

  return app;
}
