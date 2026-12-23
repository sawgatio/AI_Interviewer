import type { RequestHandler } from "express";
import type { CreateCandidateRequest, UpdateCandidateRequest } from "@ai-interviewer/contracts";
import type { CandidateService } from "./candidate.service.js";

export function createCandidateController(service: CandidateService): {
  create: RequestHandler;
  list: RequestHandler;
  getById: RequestHandler;
  update: RequestHandler;
} {
  const create: RequestHandler = async (req, res) => {
    const candidate = await service.create(req.body as CreateCandidateRequest);
    res.status(201).json({ data: candidate });
  };

  const list: RequestHandler = async (_req, res) => {
    const candidates = await service.list();
    res.status(200).json({ data: candidates });
  };

  const getById: RequestHandler = async (req, res) => {
    const candidate = await service.getById(req.params.id as string);
    res.status(200).json({ data: candidate });
  };

  const update: RequestHandler = async (req, res) => {
    const candidate = await service.update(
      req.params.id as string,
      req.body as UpdateCandidateRequest,
    );
    res.status(200).json({ data: candidate });
  };

  return { create, list, getById, update };
}
