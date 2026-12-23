import { createApp } from "./app.js";
import { loadEnv } from "./config/env.js";
import { createPrismaClient } from "./database/client.js";
import { createLogger } from "./shared/logger.js";

const env = loadEnv();
const logger = createLogger(env);
const prisma = env.DATABASE_URL ? createPrismaClient(env.DATABASE_URL) : undefined;
const app = createApp({ env, logger, ...(prisma ? { prisma } : {}) });

const server = app.listen(env.PORT, () => {
  logger.info(
    {
      port: env.PORT,
      mockMode: env.MOCK_MODE,
      voiceProvider: env.VOICE_PROVIDER,
      evaluationProvider: env.EVALUATION_PROVIDER,
      databaseConfigured: Boolean(prisma),
    },
    "API server started",
  );
});

async function shutdown(signal: string) {
  logger.info({ signal }, "Shutting down API server");
  server.close(async () => {
    if (prisma) {
      await prisma.$disconnect();
    }
    logger.info("API server closed cleanly");
    process.exit(0);
  });
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
