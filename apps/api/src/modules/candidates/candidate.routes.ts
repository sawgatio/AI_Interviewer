import { Router } from "express";
import {
  CreateCandidateRequestSchema,
  UpdateCandidateRequestSchema,
  UuidParamSchema,
} from "@ai-interviewer/contracts";
import { validateBody, validateParams } from "../../middleware/validate.js";
import { createCandidateController } from "./candidate.controller.js";
import type { CandidateService } from "./candidate.service.js";

export function createCandidateRouter(service: CandidateService): Router {
  const router = Router();
  const controller = createCandidateController(service);

  router.post("/", validateBody(CreateCandidateRequestSchema), controller.create);
  router.get("/", controller.list);
  router.get("/:id", validateParams(UuidParamSchema), controller.getById);
  router.patch(
    "/:id",
    validateParams(UuidParamSchema),
    validateBody(UpdateCandidateRequestSchema),
    controller.update,
  );

  return router;
}
