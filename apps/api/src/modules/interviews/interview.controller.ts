import type { Request, RequestHandler } from "express";
import type {
  CompleteQuestionRequest,
  CreateInterviewRequest,
  RequestFollowUpRequest,
  SubmitAnswerRequest,
} from "@ai-interviewer/contracts";
import type { InterviewService } from "./interview.service.js";

function readRequesterCandidateId(req: Request): string | undefined {
  const header = req.headers["x-candidate-id"];
  return typeof header === "string" && header.trim().length > 0 ? header.trim() : undefined;
}

export function createInterviewController(service: InterviewService): {
  create: RequestHandler;
  list: RequestHandler;
  getById: RequestHandler;
  remove: RequestHandler;
  start: RequestHandler;
  pause: RequestHandler;
  resume: RequestHandler;
  end: RequestHandler;
  getCurrentQuestion: RequestHandler;
  submitAnswer: RequestHandler;
  addFollowUp: RequestHandler;
  completeQuestion: RequestHandler;
} {
  const create: RequestHandler = async (req, res) => {
    const session = await service.create(req.body as CreateInterviewRequest);
    res.status(201).json({ data: session });
  };

  const list: RequestHandler = async (req, res) => {
    const candidateId =
      typeof req.query.candidateId === "string"
        ? req.query.candidateId
        : readRequesterCandidateId(req);
    const sessions = await service.list(candidateId);
    res.status(200).json({ data: sessions });
  };

  const getById: RequestHandler = async (req, res) => {
    const session = await service.getById(req.params.id as string, readRequesterCandidateId(req));
    res.status(200).json({ data: session });
  };

  const remove: RequestHandler = async (req, res) => {
    await service.deleteById(req.params.id as string, readRequesterCandidateId(req));
    res.status(204).send();
  };

  const start: RequestHandler = async (req, res) => {
    const current = await service.start(req.params.id as string, readRequesterCandidateId(req));
    res.status(200).json({ data: current });
  };

  const pause: RequestHandler = async (req, res) => {
    const session = await service.pause(req.params.id as string, readRequesterCandidateId(req));
    res.status(200).json({ data: session });
  };

  const resume: RequestHandler = async (req, res) => {
    const current = await service.resume(req.params.id as string, readRequesterCandidateId(req));
    res.status(200).json({ data: current });
  };

  const end: RequestHandler = async (req, res) => {
    const session = await service.end(req.params.id as string, readRequesterCandidateId(req));
    res.status(200).json({ data: session });
  };

  const getCurrentQuestion: RequestHandler = async (req, res) => {
    const current = await service.getCurrentQuestion(
      req.params.id as string,
      readRequesterCandidateId(req),
    );
    res.status(200).json({ data: current });
  };

  const submitAnswer: RequestHandler = async (req, res) => {
    const result = await service.submitAnswer(
      req.params.id as string,
      req.body as SubmitAnswerRequest,
      readRequesterCandidateId(req),
    );
    res.status(result.deduplicated ? 200 : 201).json({ data: result });
  };

  const addFollowUp: RequestHandler = async (req, res) => {
    const result = await service.addFollowUp(
      req.params.id as string,
      req.body as RequestFollowUpRequest,
      readRequesterCandidateId(req),
    );
    res.status(result.deduplicated ? 200 : 201).json({ data: result });
  };

  const completeQuestion: RequestHandler = async (req, res) => {
    const result = await service.completeQuestion(
      req.params.id as string,
      req.body as CompleteQuestionRequest,
      readRequesterCandidateId(req),
    );
    res.status(200).json({ data: result });
  };

  return {
    create,
    list,
    getById,
    remove,
    start,
    pause,
    resume,
    end,
    getCurrentQuestion,
    submitAnswer,
    addFollowUp,
    completeQuestion,
  };
}
