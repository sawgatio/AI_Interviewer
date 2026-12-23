import type {
  CandidateSessionSummaryDTO,
  CompleteQuestionRequest,
  CreateInterviewRequest,
  CurrentQuestionResponseDTO,
  RequestFollowUpRequest,
  SubmitAnswerRequest,
  TranscriptEntryDTO,
} from "@ai-interviewer/contracts";
import {
  INTERVIEW_ENGINE_CONSTANTS,
  completeCurrentQuestion,
  endInterview,
  pauseInterview,
  recordCandidateResponse,
  requestFollowUp,
  resumeInterview,
  startInterview,
} from "@ai-interviewer/interview-engine";
import type { InterviewSession } from "@prisma/client";
import type {
  CandidateRepository,
  InterviewModuleRepository,
  InterviewSessionRepository,
  SessionWithDetails,
  TranscriptRepository,
} from "../../database/repositories/index.js";
import type { EvaluationService } from "../evaluations/evaluation.service.js";
import type { AppLogger } from "../../shared/logger.js";
import { assertCandidateOwnership, mapEngineError } from "../../shared/engine-errors.js";
import { badRequestError, notFoundError } from "../../shared/errors.js";
import {
  hydrateInterviewState,
  toCandidateSessionSummary,
  toCurrentQuestionResponse,
  toTranscriptEntryDTO,
} from "./interview.mapper.js";

export class InterviewService {
  constructor(
    private readonly candidateRepo: CandidateRepository,
    private readonly moduleRepo: InterviewModuleRepository,
    private readonly sessionRepo: InterviewSessionRepository,
    private readonly transcriptRepo: TranscriptRepository,
    private readonly evaluationService?: EvaluationService,
    private readonly logger?: AppLogger,
  ) {}

  private async requireSession(
    id: string,
    requesterCandidateId?: string,
  ): Promise<SessionWithDetails> {
    const session = await this.sessionRepo.findByIdWithDetails(id);
    if (!session) {
      throw notFoundError(`Interview session ${id} not found`);
    }
    assertCandidateOwnership(session.candidateId, requesterCandidateId);
    return session;
  }

  async create(input: CreateInterviewRequest): Promise<CandidateSessionSummaryDTO> {
    const candidate = await this.candidateRepo.findById(input.candidateId);
    if (!candidate) {
      throw notFoundError(`Candidate ${input.candidateId} not found`);
    }

    const modules = await this.moduleRepo.findBySlugs(input.moduleSlugs);
    if (modules.length === 0) {
      throw badRequestError("No active interview modules matched the requested moduleSlugs", {
        moduleSlugs: input.moduleSlugs,
      });
    }

    const catalogQuestions = await this.moduleRepo.listQuestionsByModuleIds(
      modules.map((m) => m.id),
    );
    const orderedQuestions = catalogQuestions.slice(0, INTERVIEW_ENGINE_CONSTANTS.TOTAL_QUESTIONS);
    const questionSequence = orderedQuestions.map((question, idx) => {
      const order = idx + 1;
      const round = order <= INTERVIEW_ENGINE_CONSTANTS.ROUND_1_QUESTION_COUNT ? 1 : 2;
      return { questionId: question.id, round, order };
    });

    const created = await this.sessionRepo.createWithQuestions({
      candidateId: candidate.id,
      targetRole: input.targetRole ?? candidate.targetRole,
      experienceLevel: input.experienceLevel ?? candidate.experienceLevel,
      mode: input.mode,
      moduleIds: modules.map((m) => m.id),
      questionSequence,
      maxFollowUpsPerQuestion:
        input.maxFollowUpsPerQuestion ??
        INTERVIEW_ENGINE_CONSTANTS.DEFAULT_MAX_FOLLOW_UPS_PER_QUESTION,
      transcriptConsentGranted: input.transcriptConsentGranted,
    });

    return toCandidateSessionSummary(created);
  }

  async list(candidateId?: string): Promise<InterviewSession[]> {
    return this.sessionRepo.findAll(candidateId);
  }

  async getById(id: string, requesterCandidateId?: string): Promise<CandidateSessionSummaryDTO> {
    const session = await this.requireSession(id, requesterCandidateId);
    return toCandidateSessionSummary(session);
  }

  async deleteById(id: string, requesterCandidateId?: string): Promise<void> {
    const session = await this.requireSession(id, requesterCandidateId);
    await this.sessionRepo.deleteById(session.id);
  }

  async start(id: string, requesterCandidateId?: string): Promise<CurrentQuestionResponseDTO> {
    const session = await this.requireSession(id, requesterCandidateId);
    const engineState = hydrateInterviewState(session);

    try {
      const result = startInterview(engineState);
      if (!result.idempotent) {
        const nextFirst = result.state.questions.find((q) => q.order === 1)!;
        await this.sessionRepo.applyTransition({
          sessionId: session.id,
          sessionUpdate: {
            status: result.state.status,
            currentRound: result.state.currentRound,
            currentOrder: result.state.currentOrder,
            startedAt: result.state.startedAt ? new Date(result.state.startedAt) : null,
          },
          attemptUpdates: [
            {
              attemptId: nextFirst.id,
              data: {
                status: nextFirst.status,
                askedAt: nextFirst.askedAt ? new Date(nextFirst.askedAt) : null,
              },
            },
          ],
        });

        const firstAttempt = session.questionAttempts.find((a) => a.order === 1);
        if (firstAttempt) {
          await this.transcriptRepo.append({
            sessionId: session.id,
            attemptId: firstAttempt.id,
            speaker: "INTERVIEWER",
            kind: "MAIN_QUESTION",
            content: firstAttempt.question.candidatePrompt,
            idempotencyKey: `main-q-${firstAttempt.id}`,
          });
        }
      }
      const updated = await this.requireSession(id, requesterCandidateId);
      return toCurrentQuestionResponse(updated);
    } catch (err) {
      throw mapEngineError(err);
    }
  }

  async pause(id: string, requesterCandidateId?: string): Promise<CandidateSessionSummaryDTO> {
    const session = await this.requireSession(id, requesterCandidateId);
    try {
      const result = pauseInterview(hydrateInterviewState(session));
      if (!result.idempotent) {
        await this.sessionRepo.updateSessionState(session.id, {
          status: result.state.status,
          pausedAt: result.state.pausedAt ? new Date(result.state.pausedAt) : null,
        });
      }
      return toCandidateSessionSummary(await this.requireSession(id, requesterCandidateId));
    } catch (err) {
      throw mapEngineError(err);
    }
  }

  async resume(id: string, requesterCandidateId?: string): Promise<CurrentQuestionResponseDTO> {
    const session = await this.requireSession(id, requesterCandidateId);
    try {
      const result = resumeInterview(hydrateInterviewState(session));
      if (!result.idempotent) {
        await this.sessionRepo.updateSessionState(session.id, {
          status: result.state.status,
          pausedAt: null,
        });
      }
      return toCurrentQuestionResponse(await this.requireSession(id, requesterCandidateId));
    } catch (err) {
      throw mapEngineError(err);
    }
  }

  async end(id: string, requesterCandidateId?: string): Promise<CandidateSessionSummaryDTO> {
    const session = await this.requireSession(id, requesterCandidateId);
    try {
      const result = endInterview(hydrateInterviewState(session));
      if (!result.idempotent) {
        await this.sessionRepo.updateSessionState(session.id, {
          status: result.state.status,
          endedAt: result.state.endedAt ? new Date(result.state.endedAt) : null,
          pausedAt: null,
        });
      }
      return toCandidateSessionSummary(await this.requireSession(id, requesterCandidateId));
    } catch (err) {
      throw mapEngineError(err);
    }
  }

  async getCurrentQuestion(
    id: string,
    requesterCandidateId?: string,
  ): Promise<CurrentQuestionResponseDTO> {
    const session = await this.requireSession(id, requesterCandidateId);
    return toCurrentQuestionResponse(session);
  }

  async submitAnswer(
    id: string,
    input: SubmitAnswerRequest,
    requesterCandidateId?: string,
  ): Promise<{
    deduplicated: boolean;
    entry: TranscriptEntryDTO;
    current: CurrentQuestionResponseDTO;
  }> {
    const session = await this.requireSession(id, requesterCandidateId);
    try {
      const result = recordCandidateResponse(hydrateInterviewState(session), {
        content: input.content,
        ...(input.questionOrder !== undefined ? { questionOrder: input.questionOrder } : {}),
        ...(input.idempotencyKey !== undefined ? { idempotencyKey: input.idempotencyKey } : {}),
      });

      const active = result.extras.activeQuestion;
      const appended = await this.transcriptRepo.append({
        sessionId: session.id,
        attemptId: active.id,
        speaker: "CANDIDATE",
        kind: result.extras.isFollowUpAnswer ? "FOLLOW_UP_ANSWER" : "ANSWER",
        content: input.content,
        ...(input.idempotencyKey !== undefined ? { idempotencyKey: input.idempotencyKey } : {}),
      });

      if (!appended.deduplicated) {
        await this.sessionRepo.updateAttemptState(active.id, { status: active.status });
      }

      const updated = await this.requireSession(id, requesterCandidateId);
      return {
        deduplicated: appended.deduplicated,
        entry: toTranscriptEntryDTO(appended.entry),
        current: toCurrentQuestionResponse(updated),
      };
    } catch (err) {
      throw mapEngineError(err);
    }
  }

  async addFollowUp(
    id: string,
    input: RequestFollowUpRequest,
    requesterCandidateId?: string,
  ): Promise<{
    followUpCount: number;
    remainingFollowUps: number;
    deduplicated: boolean;
    entry: TranscriptEntryDTO;
  }> {
    const session = await this.requireSession(id, requesterCandidateId);
    try {
      const existingTranscript = input.idempotencyKey
        ? (await this.transcriptRepo.listBySession(session.id)).find(
            (e) => e.idempotencyKey === input.idempotencyKey,
          )
        : undefined;
      if (existingTranscript) {
        const active = session.questionAttempts.find((a) => a.order === session.currentOrder);
        const count = active?.followUpCount ?? 0;
        return {
          followUpCount: count,
          remainingFollowUps: Math.max(0, session.maxFollowUpsPerQuestion - count),
          deduplicated: true,
          entry: toTranscriptEntryDTO(existingTranscript),
        };
      }

      const result = requestFollowUp(hydrateInterviewState(session), {
        prompt: input.prompt,
        ...(input.questionOrder !== undefined ? { questionOrder: input.questionOrder } : {}),
        ...(input.idempotencyKey !== undefined ? { idempotencyKey: input.idempotencyKey } : {}),
      });

      const active = result.state.questions.find((q) => q.order === result.state.currentOrder)!;
      const appended = await this.transcriptRepo.append({
        sessionId: session.id,
        attemptId: active.id,
        speaker: "INTERVIEWER",
        kind: "FOLLOW_UP",
        content: input.prompt,
        ...(input.idempotencyKey !== undefined ? { idempotencyKey: input.idempotencyKey } : {}),
      });

      if (!appended.deduplicated) {
        await this.sessionRepo.updateAttemptState(active.id, {
          status: active.status,
          followUpCount: active.followUpCount,
        });
      }

      return {
        followUpCount: result.extras.followUpCount,
        remainingFollowUps: result.extras.remainingFollowUps,
        deduplicated: appended.deduplicated,
        entry: toTranscriptEntryDTO(appended.entry),
      };
    } catch (err) {
      throw mapEngineError(err);
    }
  }

  async completeQuestion(
    id: string,
    input: CompleteQuestionRequest,
    requesterCandidateId?: string,
  ): Promise<{
    idempotent: boolean;
    completedOrder: number;
    round1JustCompleted: boolean;
    interviewCompleted: boolean;
    current: CurrentQuestionResponseDTO;
  }> {
    const session = await this.requireSession(id, requesterCandidateId);
    try {
      const result = completeCurrentQuestion(hydrateInterviewState(session), {
        ...(input.questionOrder !== undefined ? { questionOrder: input.questionOrder } : {}),
        ...(input.idempotencyKey !== undefined ? { idempotencyKey: input.idempotencyKey } : {}),
        advanceImmediately: true,
      });

      if (!result.idempotent) {
        const attemptUpdates: Array<{
          attemptId: string;
          data: {
            status: "COMPLETED" | "ASKED";
            completedAt?: Date | null;
            askedAt?: Date | null;
          };
        }> = [
          {
            attemptId: result.extras.completedQuestion.id,
            data: {
              status: "COMPLETED",
              completedAt: result.extras.completedQuestion.completedAt
                ? new Date(result.extras.completedQuestion.completedAt)
                : new Date(),
            },
          },
        ];

        if (result.extras.nextQuestion) {
          attemptUpdates.push({
            attemptId: result.extras.nextQuestion.id,
            data: {
              status: "ASKED",
              askedAt: result.extras.nextQuestion.askedAt
                ? new Date(result.extras.nextQuestion.askedAt)
                : new Date(),
            },
          });
        }

        await this.sessionRepo.applyTransition({
          sessionId: session.id,
          sessionUpdate: {
            status: result.state.status,
            currentRound: result.state.currentRound,
            currentOrder: result.state.currentOrder,
            round1CompletedAt: result.state.round1CompletedAt
              ? new Date(result.state.round1CompletedAt)
              : null,
            endedAt: result.state.endedAt ? new Date(result.state.endedAt) : null,
          },
          attemptUpdates,
        });

        if (result.extras.nextQuestion) {
          const nextAttempt = session.questionAttempts.find(
            (a) => a.id === result.extras.nextQuestion?.id,
          );
          if (nextAttempt) {
            await this.transcriptRepo.append({
              sessionId: session.id,
              attemptId: nextAttempt.id,
              speaker: "INTERVIEWER",
              kind: "MAIN_QUESTION",
              content: nextAttempt.question.candidatePrompt,
              idempotencyKey: `main-q-${nextAttempt.id}`,
            });
          }
        }

        // Run evaluation decoupled and non-fatally so provider errors never block progression.
        if (this.evaluationService) {
          try {
            await this.evaluationService.evaluateAttempt(
              session.id,
              result.extras.completedQuestion.id,
              requesterCandidateId,
            );
            if (result.extras.round1JustCompleted) {
              await this.evaluationService.generateRound1Report(session.id, requesterCandidateId);
            }
            if (result.extras.interviewCompleted) {
              await this.evaluationService.generateFinalReport(session.id, requesterCandidateId);
            }
          } catch (evalErr) {
            this.logger?.error(
              {
                err: evalErr,
                sessionId: session.id,
                attemptId: result.extras.completedQuestion.id,
              },
              "Non-fatal evaluation error after question completion",
            );
          }
        }
      }

      const updated = await this.requireSession(id, requesterCandidateId);
      return {
        idempotent: result.idempotent,
        completedOrder: result.extras.completedQuestion.order,
        round1JustCompleted: result.extras.round1JustCompleted,
        interviewCompleted: result.extras.interviewCompleted,
        current: toCurrentQuestionResponse(updated),
      };
    } catch (err) {
      throw mapEngineError(err);
    }
  }
}
