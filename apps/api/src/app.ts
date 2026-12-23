import { randomUUID } from "node:crypto";
import type { PrismaClient } from "@prisma/client";
import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import { pinoHttp } from "pino-http";
import type { HealthResponse } from "@ai-interviewer/contracts";
import type { AppEnv } from "./config/env.js";
import { checkDatabaseConnection } from "./database/client.js";
import {
  CandidateRepository,
  EvaluationRepository,
  InterviewModuleRepository,
  InterviewSessionRepository,
  TranscriptRepository,
} from "./database/repositories/index.js";
import { createErrorHandler, notFoundHandler } from "./middleware/error-handler.js";
import { createRateLimiter } from "./middleware/rate-limit.js";
import { createAgentRouter } from "./modules/agent/agent.routes.js";
import { AgentToolsService } from "./modules/agent/agent-tools.service.js";
import { createModulesRouter } from "./modules/catalog/module.routes.js";
import { createCandidateRouter } from "./modules/candidates/candidate.routes.js";
import { CandidateService } from "./modules/candidates/candidate.service.js";
import { createEvaluationProvider } from "./modules/evaluations/evaluation.provider.js";
import { createEvaluationRouter } from "./modules/evaluations/evaluation.routes.js";
import { EvaluationService } from "./modules/evaluations/evaluation.service.js";
import { createInterviewRouter } from "./modules/interviews/interview.routes.js";
import { InterviewService } from "./modules/interviews/interview.service.js";
import { createReportRouter } from "./modules/reports/report.routes.js";
import { ReportService } from "./modules/reports/report.service.js";
import { createVoiceProvider } from "./modules/voice/voice.provider.js";
import { createVoiceRouter } from "./modules/voice/voice.routes.js";
import { VoiceSessionService } from "./modules/voice/voice.service.js";
import { createLogger, type AppLogger } from "./shared/logger.js";

export interface CreateAppOptions {
  env: AppEnv;
  logger?: AppLogger;
  prisma?: PrismaClient;
}

export function createApp({ env, logger = createLogger(env), prisma }: CreateAppOptions): Express {
  const app = express();

  app.disable("x-powered-by");
  app.use(helmet());
  app.use(
    cors({
      origin: env.CORS_ORIGIN.split(",").map((origin) => origin.trim()),
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "256kb" }));
  app.use(
    "/api/v1",
    createRateLimiter({
      maxRequests: env.RATE_LIMIT_MAX_REQUESTS,
      windowMs: 60 * 1000,
      enabled: env.NODE_ENV !== "test",
    }),
  );
  app.use(
    pinoHttp({
      logger,
      genReqId: (req) => {
        const header = req.headers["x-request-id"];
        return typeof header === "string" && header.length > 0 ? header : randomUUID();
      },
    }),
  );

  const healthHandler: express.RequestHandler = async (_req, res) => {
    const dbStatus = prisma
      ? (await checkDatabaseConnection(prisma))
        ? "connected"
        : "disconnected"
      : "skipped";

    const body: HealthResponse = {
      status: dbStatus === "disconnected" ? "degraded" : "ok",
      service: "ai-interviewer-api",
      mockMode: env.MOCK_MODE,
      database: dbStatus,
      timestamp: new Date().toISOString(),
    };
    res.status(dbStatus === "disconnected" ? 503 : 200).json(body);
  };

  app.get("/health", healthHandler);
  app.get("/api/v1/health", healthHandler);

  if (prisma) {
    const candidateRepo = new CandidateRepository(prisma);
    const moduleRepo = new InterviewModuleRepository(prisma);
    const sessionRepo = new InterviewSessionRepository(prisma);
    const transcriptRepo = new TranscriptRepository(prisma);
    const evaluationRepo = new EvaluationRepository(prisma);

    const evaluationService = new EvaluationService(
      createEvaluationProvider(env),
      sessionRepo,
      transcriptRepo,
      evaluationRepo,
    );
    const candidateService = new CandidateService(candidateRepo);
    const interviewService = new InterviewService(
      candidateRepo,
      moduleRepo,
      sessionRepo,
      transcriptRepo,
      evaluationService,
      logger,
    );
    const voiceService = new VoiceSessionService(createVoiceProvider(env), sessionRepo);
    const reportService = new ReportService(sessionRepo, transcriptRepo, evaluationRepo);
    const agentToolsService = new AgentToolsService(interviewService, sessionRepo, transcriptRepo);

    app.use("/api/v1/modules", createModulesRouter(prisma));
    app.use("/api/v1/candidates", createCandidateRouter(candidateService));
    app.use("/api/v1/interviews", createInterviewRouter(interviewService));
    app.use("/api/v1/interviews", createAgentRouter(agentToolsService));
    app.use("/api/v1/interviews", createEvaluationRouter(evaluationService));
    app.use("/api/v1/interviews", createReportRouter(reportService));
    app.use("/api/v1/voice", createVoiceRouter(voiceService));
  }

  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));

  return app;
}
