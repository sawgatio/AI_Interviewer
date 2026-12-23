import { Router } from "express";
import { UuidParamSchema } from "@ai-interviewer/contracts";
import { validateParams } from "../../middleware/validate.js";
import { createReportController } from "./report.controller.js";
import type { ReportService } from "./report.service.js";

export function createReportRouter(service: ReportService): Router {
  const router = Router();
  const controller = createReportController(service);

  router.get("/:id/report", validateParams(UuidParamSchema), controller.getReport);
  router.get("/:id/transcript", validateParams(UuidParamSchema), controller.getTranscript);

  return router;
}
