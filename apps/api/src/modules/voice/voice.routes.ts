import { Router } from "express";
import { CreateVoiceSessionRequestSchema, UuidParamSchema } from "@ai-interviewer/contracts";
import { validateBody, validateParams } from "../../middleware/validate.js";
import { createVoiceController } from "./voice.controller.js";
import type { VoiceSessionService } from "./voice.service.js";

export function createVoiceRouter(service: VoiceSessionService): Router {
  const router = Router();
  const controller = createVoiceController(service);

  router.post("/sessions", validateBody(CreateVoiceSessionRequestSchema), controller.create);
  router.delete("/sessions/:id", validateParams(UuidParamSchema), controller.remove);

  return router;
}
