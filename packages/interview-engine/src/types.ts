import type {
  InterviewMode,
  QuestionAttemptStatus,
  RoundNumber,
  SessionStatus,
} from "@ai-interviewer/contracts";

export const INTERVIEW_ENGINE_CONSTANTS = {
  ROUND_1_QUESTION_COUNT: 10,
  ROUND_2_QUESTION_COUNT: 10,
  TOTAL_QUESTIONS: 20,
  DEFAULT_MAX_FOLLOW_UPS_PER_QUESTION: 3,
} as const;

export interface EngineQuestionItem {
  id: string;
  questionId: string;
  round: RoundNumber;
  order: number;
  status: QuestionAttemptStatus;
  followUpCount: number;
  askedAt: string | null;
  completedAt: string | null;
}

export interface EngineFollowUpRecord {
  questionOrder: number;
  prompt: string;
  idempotencyKey?: string;
  createdAt: string;
}

export interface EngineResponseRecord {
  questionOrder: number;
  content: string;
  isFollowUpAnswer: boolean;
  idempotencyKey?: string;
  createdAt: string;
}

export interface InterviewState {
  sessionId: string;
  mode: InterviewMode;
  status: SessionStatus;
  currentRound: RoundNumber;
  currentOrder: number | null;
  maxFollowUpsPerQuestion: number;
  questions: EngineQuestionItem[];
  processedIdempotencyKeys: string[];
  followUpHistory: EngineFollowUpRecord[];
  round1CompletedAt: string | null;
  startedAt: string | null;
  pausedAt: string | null;
  endedAt: string | null;
  failureReason: string | null;
}

export interface TransitionResult<TExtras = Record<string, never>> {
  state: InterviewState;
  idempotent: boolean;
  extras: TExtras;
}

export interface RoundCompletionStatus {
  round1CompletedCount: number;
  round1Total: number;
  round1Complete: boolean;
  round2CompletedCount: number;
  round2Total: number;
  round2Complete: boolean;
  totalCompleted: number;
  totalQuestions: number;
  interviewComplete: boolean;
}
