import type {
  CandidateQuestionDTO,
  CandidateSessionSummaryDTO,
  CurrentQuestionResponseDTO,
  InterviewReportDTO,
  RoundNumber,
  TranscriptEntryDTO,
} from "@ai-interviewer/contracts";
import type { InterviewState } from "@ai-interviewer/interview-engine";
import type { InterviewReport, TranscriptEntry } from "@prisma/client";
import type { SessionWithDetails } from "../../database/repositories/index.js";

function toRoundNumber(value: number): RoundNumber {
  return value === 2 ? 2 : 1;
}

export function hydrateInterviewState(session: SessionWithDetails): InterviewState {
  return {
    sessionId: session.id,
    mode: session.mode,
    status: session.status,
    currentRound: toRoundNumber(session.currentRound),
    currentOrder: session.currentOrder,
    maxFollowUpsPerQuestion: session.maxFollowUpsPerQuestion,
    questions: session.questionAttempts.map((attempt) => ({
      id: attempt.id,
      questionId: attempt.questionId,
      round: toRoundNumber(attempt.round),
      order: attempt.order,
      status: attempt.status,
      followUpCount: attempt.followUpCount,
      askedAt: attempt.askedAt ? attempt.askedAt.toISOString() : null,
      completedAt: attempt.completedAt ? attempt.completedAt.toISOString() : null,
    })),
    processedIdempotencyKeys: [],
    followUpHistory: [],
    round1CompletedAt: session.round1CompletedAt ? session.round1CompletedAt.toISOString() : null,
    startedAt: session.startedAt ? session.startedAt.toISOString() : null,
    pausedAt: session.pausedAt ? session.pausedAt.toISOString() : null,
    endedAt: session.endedAt ? session.endedAt.toISOString() : null,
    failureReason: session.failureReason,
  };
}

export function toCandidateQuestionFromAttempt(
  attempt: SessionWithDetails["questionAttempts"][number],
): CandidateQuestionDTO {
  // Strictly allow-list candidate-visible fields only; private rubrics/answers never cross here.
  return {
    id: attempt.question.externalKey,
    moduleSlug: attempt.question.module.slug,
    round: toRoundNumber(attempt.round),
    order: attempt.order,
    topic: attempt.question.topic,
    difficulty: attempt.question.difficulty,
    candidatePrompt: attempt.question.candidatePrompt,
    ...(attempt.question.context !== null ? { context: attempt.question.context } : {}),
    ...(attempt.question.codeSnippet !== null ? { codeSnippet: attempt.question.codeSnippet } : {}),
    tags: [...attempt.question.tags],
  };
}

export function toCandidateSessionSummary(session: SessionWithDetails): CandidateSessionSummaryDTO {
  const completedQuestions = session.questionAttempts.filter(
    (q) => q.status === "COMPLETED" || q.status === "EVALUATED",
  ).length;

  return {
    id: session.id,
    candidateId: session.candidateId,
    targetRole: session.targetRole,
    experienceLevel: session.experienceLevel,
    mode: session.mode,
    status: session.status,
    currentRound: toRoundNumber(session.currentRound),
    currentOrder: session.currentOrder,
    totalQuestions: session.questionAttempts.length,
    completedQuestions,
    selectedModules: session.modules.map((m) => ({
      slug: m.module.slug,
      title: m.module.title,
    })),
    maxFollowUpsPerQuestion: session.maxFollowUpsPerQuestion,
    transcriptConsentGranted: session.transcriptConsentGranted,
    round1CompletedAt: session.round1CompletedAt ? session.round1CompletedAt.toISOString() : null,
    startedAt: session.startedAt ? session.startedAt.toISOString() : null,
    pausedAt: session.pausedAt ? session.pausedAt.toISOString() : null,
    endedAt: session.endedAt ? session.endedAt.toISOString() : null,
    createdAt: session.createdAt.toISOString(),
    updatedAt: session.updatedAt.toISOString(),
  };
}

export function toCurrentQuestionResponse(session: SessionWithDetails): CurrentQuestionResponseDTO {
  const activeAttempt =
    session.currentOrder !== null
      ? (session.questionAttempts.find((a) => a.order === session.currentOrder) ?? null)
      : null;

  return {
    sessionId: session.id,
    status: session.status,
    currentRound: toRoundNumber(session.currentRound),
    attemptId: activeAttempt?.id ?? null,
    attemptStatus: activeAttempt?.status ?? null,
    followUpCount: activeAttempt?.followUpCount ?? 0,
    maxFollowUpsPerQuestion: session.maxFollowUpsPerQuestion,
    question: activeAttempt ? toCandidateQuestionFromAttempt(activeAttempt) : null,
  };
}

export function toTranscriptEntryDTO(entry: TranscriptEntry): TranscriptEntryDTO {
  return {
    id: entry.id,
    attemptId: entry.attemptId,
    speaker: entry.speaker,
    kind: entry.kind,
    content: entry.content,
    sequenceNumber: entry.sequenceNumber,
    createdAt: entry.createdAt.toISOString(),
  };
}

export function toInterviewReportDTO(report: InterviewReport): InterviewReportDTO {
  return {
    id: report.id,
    sessionId: report.sessionId,
    type: report.type,
    totalScore: report.totalScore,
    maxScore: report.maxScore,
    recommendation: report.recommendation,
    summary: report.summaryJson,
    createdAt: report.createdAt.toISOString(),
  };
}
