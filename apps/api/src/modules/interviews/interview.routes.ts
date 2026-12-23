import { Router } from "express";
import {
  CompleteQuestionRequestSchema,
  CreateInterviewRequestSchema,
  RequestFollowUpRequestSchema,
  SubmitAnswerRequestSchema,
  UuidParamSchema,
} from "@ai-interviewer/contracts";
import { validateBody, validateParams } from "../../middleware/validate.js";
import { createInterviewController } from "./interview.controller.js";
import type { InterviewService } from "./interview.service.js";

export function createInterviewRouter(service: InterviewService): Router {
  const router = Router();
  const controller = createInterviewController(service);

  router.post("/", validateBody(CreateInterviewRequestSchema), controller.create);
  router.get("/", controller.list);
  router.get("/:id", validateParams(UuidParamSchema), controller.getById);
  router.delete("/:id", validateParams(UuidParamSchema), controller.remove);

  router.post("/:id/start", validateParams(UuidParamSchema), controller.start);
  router.post("/:id/pause", validateParams(UuidParamSchema), controller.pause);
  router.post("/:id/resume", validateParams(UuidParamSchema), controller.resume);
  router.post("/:id/end", validateParams(UuidParamSchema), controller.end);

  router.get(
    "/:id/current-question",
    validateParams(UuidParamSchema),
    controller.getCurrentQuestion,
  );
  router.post(
    "/:id/answers",
    validateParams(UuidParamSchema),
    validateBody(SubmitAnswerRequestSchema),
    controller.submitAnswer,
  );
  router.post(
    "/:id/follow-ups",
    validateParams(UuidParamSchema),
    validateBody(RequestFollowUpRequestSchema),
    controller.addFollowUp,
  );
  router.post(
    "/:id/complete-question",
    validateParams(UuidParamSchema),
    validateBody(CompleteQuestionRequestSchema),
    controller.completeQuestion,
  );

  return router;
}
