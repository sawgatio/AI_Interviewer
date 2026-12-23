import type { Request, RequestHandler } from "express";
import type { CreateVoiceSessionRequest } from "@ai-interviewer/contracts";
import type { VoiceSessionService } from "./voice.service.js";

function readRequesterCandidateId(req: Request): string | undefined {
  const header = req.headers["x-candidate-id"];
  return typeof header === "string" && header.trim().length > 0 ? header.trim() : undefined;
}

export function createVoiceController(service: VoiceSessionService): {
  create: RequestHandler;
  remove: RequestHandler;
} {
  const create: RequestHandler = async (req, res) => {
    const body = req.body as CreateVoiceSessionRequest;
    const voiceSession = await service.createSession(
      body.interviewSessionId,
      readRequesterCandidateId(req),
    );
    res.status(201).json({ data: voiceSession });
  };

  const remove: RequestHandler = async (req, res) => {
    const voiceSession = await service.closeSession(
      req.params.id as string,
      readRequesterCandidateId(req),
    );
    res.status(200).json({ data: voiceSession });
  };

  return { create, remove };
}
