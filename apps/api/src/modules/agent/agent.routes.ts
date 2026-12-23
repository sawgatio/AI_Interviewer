import { Router, type Request, type RequestHandler } from "express";
import { UuidParamSchema } from "@ai-interviewer/contracts";
import { validateBody, validateParams } from "../../middleware/validate.js";
import { AgentToolInvocationSchema, type AgentToolInvocation } from "./agent-tools.schema.js";
import type { AgentToolsService } from "./agent-tools.service.js";

function readRequesterCandidateId(req: Request): string | undefined {
  const header = req.headers["x-candidate-id"];
  return typeof header === "string" && header.trim().length > 0 ? header.trim() : undefined;
}

export function createAgentRouter(service: AgentToolsService): Router {
  const router = Router();

  const getPrompt: RequestHandler = async (req, res) => {
    const data = await service.getPromptContext(
      req.params.id as string,
      readRequesterCandidateId(req),
    );
    res.status(200).json({ data });
  };

  const invokeTool: RequestHandler = async (req, res) => {
    const data = await service.executeTool(
      req.params.id as string,
      req.body as AgentToolInvocation,
      readRequesterCandidateId(req),
    );
    res.status(200).json({ data });
  };

  router.get("/:id/agent-prompt", validateParams(UuidParamSchema), getPrompt);
  router.post(
    "/:id/agent-tools",
    validateParams(UuidParamSchema),
    validateBody(AgentToolInvocationSchema),
    invokeTool,
  );

  return router;
}
