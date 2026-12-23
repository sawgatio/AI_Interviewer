import { createApp } from "./app.js";
import { loadEnv } from "./config/env.js";
import { createLogger } from "./shared/logger.js";

const env = loadEnv();
const logger = createLogger(env);
const app = createApp({ env, logger });

const server = app.listen(env.PORT, () => {
  logger.info(
    {
      port: env.PORT,
      mockMode: env.MOCK_MODE,
      voiceProvider: env.VOICE_PROVIDER,
      evaluationProvider: env.EVALUATION_PROVIDER,
    },
    "API server started",
  );
});

function shutdown(signal: string) {
  logger.info({ signal }, "Shutting down API server");
  server.close(() => {
    logger.info("API server closed cleanly");
    process.exit(0);
  });
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
