import { Router, type Request, type RequestHandler } from "express";
import { z } from "zod";
import { UuidParamSchema } from "@ai-interviewer/contracts";
import { validateParams } from "../../middleware/validate.js";
import type { EvaluationService } from "./evaluation.service.js";

const AttemptParamsSchema = z.object({
  id: z.string().uuid(),
  attemptId: z.string().uuid(),
});

function readRequesterCandidateId(req: Request): string | undefined {
  const header = req.headers["x-candidate-id"];
  return typeof header === "string" && header.trim().length > 0 ? header.trim() : undefined;
}

export function createEvaluationRouter(service: EvaluationService): Router {
  const router = Router();

  const evaluateAttempt: RequestHandler = async (req, res) => {
    const evaluation = await service.evaluateAttempt(
      req.params.id as string,
      req.params.attemptId as string,
      readRequesterCandidateId(req),
    );
    res.status(200).json({ data: evaluation });
  };

  const generateRound1: RequestHandler = async (req, res) => {
    const report = await service.generateRound1Report(
      req.params.id as string,
      readRequesterCandidateId(req),
    );
    res.status(200).json({ data: report });
  };

  const generateFinal: RequestHandler = async (req, res) => {
    const report = await service.generateFinalReport(
      req.params.id as string,
      readRequesterCandidateId(req),
    );
    res.status(200).json({ data: report });
  };

  router.post(
    "/:id/evaluations/attempts/:attemptId",
    validateParams(AttemptParamsSchema),
    evaluateAttempt,
  );
  router.post("/:id/reports/round-1", validateParams(UuidParamSchema), generateRound1);
  router.post("/:id/reports/final", validateParams(UuidParamSchema), generateFinal);

  return router;
}
