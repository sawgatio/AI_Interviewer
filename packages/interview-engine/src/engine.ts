import type { InterviewMode, RoundNumber } from "@ai-interviewer/contracts";
import { InterviewEngineError } from "./errors.js";
import {
  INTERVIEW_ENGINE_CONSTANTS,
  type EngineQuestionItem,
  type InterviewState,
  type RoundCompletionStatus,
  type TransitionResult,
} from "./types.js";

const ACTIVE_QUESTION_STATUSES = new Set(["ASKED", "ANSWERING", "FOLLOW_UP"]);

function cloneState(state: InterviewState): InterviewState {
  return {
    ...state,
    questions: state.questions.map((question) => ({ ...question })),
    processedIdempotencyKeys: [...state.processedIdempotencyKeys],
    followUpHistory: state.followUpHistory.map((item) => ({ ...item })),
  };
}

function assertSingleActiveQuestionInvariant(state: InterviewState): void {
  const active = state.questions.filter((q) => ACTIVE_QUESTION_STATUSES.has(q.status));
  if (active.length > 1) {
    throw new InterviewEngineError(
      "INVALID_TRANSITION",
      `Invariant violation: expected at most 1 active main question, found ${active.length}`,
    );
  }
}

function hasProcessedKey(state: InterviewState, idempotencyKey?: string): boolean {
  return Boolean(idempotencyKey && state.processedIdempotencyKeys.includes(idempotencyKey));
}

function addProcessedKey(state: InterviewState, idempotencyKey?: string): void {
  if (idempotencyKey && !state.processedIdempotencyKeys.includes(idempotencyKey)) {
    state.processedIdempotencyKeys.push(idempotencyKey);
  }
}

function getExpectedRound(order: number): RoundNumber {
  return order <= INTERVIEW_ENGINE_CONSTANTS.ROUND_1_QUESTION_COUNT ? 1 : 2;
}

export function createInterviewState(input: {
  sessionId: string;
  mode: InterviewMode;
  maxFollowUpsPerQuestion?: number;
}): InterviewState {
  return {
    sessionId: input.sessionId,
    mode: input.mode,
    status: "CREATED",
    currentRound: 1,
    currentOrder: null,
    maxFollowUpsPerQuestion:
      input.maxFollowUpsPerQuestion ??
      INTERVIEW_ENGINE_CONSTANTS.DEFAULT_MAX_FOLLOW_UPS_PER_QUESTION,
    questions: [],
    processedIdempotencyKeys: [],
    followUpHistory: [],
    round1CompletedAt: null,
    startedAt: null,
    pausedAt: null,
    endedAt: null,
    failureReason: null,
  };
}

export function initializeQuestionSequence(
  state: InterviewState,
  items: Array<{ id: string; questionId: string; round: RoundNumber; order: number }>,
  options?: { allowPartialSequence?: boolean },
): TransitionResult {
  if (state.status !== "CREATED") {
    throw new InterviewEngineError(
      "INVALID_TRANSITION",
      `Cannot initialize questions when session status is ${state.status}`,
    );
  }

  if (items.length === 0) {
    throw new InterviewEngineError(
      "INVALID_QUESTION_SEQUENCE",
      "Question sequence cannot be empty",
    );
  }

  if (
    !options?.allowPartialSequence &&
    items.length !== INTERVIEW_ENGINE_CONSTANTS.TOTAL_QUESTIONS
  ) {
    throw new InterviewEngineError(
      "INVALID_QUESTION_SEQUENCE",
      `Expected ${INTERVIEW_ENGINE_CONSTANTS.TOTAL_QUESTIONS} questions, received ${items.length}`,
    );
  }

  const sorted = [...items].sort((a, b) => a.order - b.order);
  const seenQuestionIds = new Set<string>();
  const questions: EngineQuestionItem[] = sorted.map((item, idx) => {
    const expectedOrder = idx + 1;
    if (item.order !== expectedOrder) {
      throw new InterviewEngineError(
        "INVALID_QUESTION_SEQUENCE",
        `Question order must be contiguous starting at 1 (expected ${expectedOrder}, got ${item.order})`,
      );
    }
    const expectedRound = getExpectedRound(item.order);
    if (item.round !== expectedRound) {
      throw new InterviewEngineError(
        "ROUND_BOUNDARY_VIOLATION",
        `Question at order ${item.order} must belong to round ${expectedRound} (got round ${item.round})`,
      );
    }
    if (seenQuestionIds.has(item.questionId)) {
      throw new InterviewEngineError(
        "INVALID_QUESTION_SEQUENCE",
        `Duplicate questionId in sequence: ${item.questionId}`,
      );
    }
    seenQuestionIds.add(item.questionId);

    return {
      id: item.id,
      questionId: item.questionId,
      round: item.round,
      order: item.order,
      status: "PENDING",
      followUpCount: 0,
      askedAt: null,
      completedAt: null,
    };
  });

  const next = cloneState(state);
  next.questions = questions;
  next.status = "READY";
  next.currentRound = 1;
  next.currentOrder = 1;

  return { state: next, idempotent: false, extras: {} };
}

export function startInterview(
  state: InterviewState,
  now: string = new Date().toISOString(),
): TransitionResult<{ activeQuestion: EngineQuestionItem }> {
  if (state.status === "IN_PROGRESS") {
    const active = getCurrentQuestion(state);
    if (!active) {
      throw new InterviewEngineError(
        "NO_ACTIVE_QUESTION",
        "In-progress session has no active question",
      );
    }
    return { state: cloneState(state), idempotent: true, extras: { activeQuestion: active } };
  }

  if (state.status !== "READY") {
    throw new InterviewEngineError(
      "INVALID_TRANSITION",
      `Cannot start interview from status ${state.status}`,
    );
  }

  const next = cloneState(state);
  const firstQuestion = next.questions.find((q) => q.order === 1);
  if (!firstQuestion) {
    throw new InterviewEngineError("NO_ACTIVE_QUESTION", "Question sequence has no question #1");
  }

  firstQuestion.status = "ASKED";
  firstQuestion.askedAt = now;
  next.status = "IN_PROGRESS";
  next.currentRound = firstQuestion.round;
  next.currentOrder = firstQuestion.order;
  next.startedAt = now;

  assertSingleActiveQuestionInvariant(next);
  return { state: next, idempotent: false, extras: { activeQuestion: { ...firstQuestion } } };
}

export function getCurrentQuestion(state: InterviewState): EngineQuestionItem | null {
  if (state.currentOrder === null) {
    return null;
  }
  const found = state.questions.find((q) => q.order === state.currentOrder);
  return found ? { ...found } : null;
}

export function assertCanAccessOrder(state: InterviewState, requestedOrder: number): void {
  if (state.currentOrder === null) {
    throw new InterviewEngineError("NO_ACTIVE_QUESTION", "No active question exists");
  }
  if (requestedOrder !== state.currentOrder) {
    throw new InterviewEngineError(
      "QUESTION_SKIP_NOT_ALLOWED",
      `Cannot jump to question ${requestedOrder}; active question is ${state.currentOrder}`,
    );
  }
}

export function recordCandidateResponse(
  state: InterviewState,
  input: {
    content: string;
    questionOrder?: number;
    idempotencyKey?: string;
    now?: string;
  },
): TransitionResult<{ isFollowUpAnswer: boolean; activeQuestion: EngineQuestionItem }> {
  const trimmed = input.content.trim();
  if (trimmed.length === 0) {
    throw new InterviewEngineError("EMPTY_RESPONSE", "Candidate response cannot be empty");
  }

  if (hasProcessedKey(state, input.idempotencyKey)) {
    const active = getCurrentQuestion(state);
    if (!active) {
      throw new InterviewEngineError("NO_ACTIVE_QUESTION", "No active question found");
    }
    return {
      state: cloneState(state),
      idempotent: true,
      extras: { isFollowUpAnswer: active.followUpCount > 0, activeQuestion: active },
    };
  }

  if (state.status !== "IN_PROGRESS") {
    throw new InterviewEngineError(
      "INVALID_TRANSITION",
      `Cannot record response while session status is ${state.status}`,
    );
  }

  if (input.questionOrder !== undefined) {
    assertCanAccessOrder(state, input.questionOrder);
  }

  const next = cloneState(state);
  const current = next.questions.find((q) => q.order === next.currentOrder);
  if (!current) {
    throw new InterviewEngineError("NO_ACTIVE_QUESTION", "No active question to answer");
  }

  if (current.status === "EVALUATED" || current.status === "COMPLETED") {
    throw new InterviewEngineError(
      "QUESTION_ALREADY_COMPLETED",
      `Question ${current.order} has already been completed`,
    );
  }

  const isFollowUpAnswer = current.status === "FOLLOW_UP";
  current.status = "ANSWERING";
  addProcessedKey(next, input.idempotencyKey);
  assertSingleActiveQuestionInvariant(next);

  return {
    state: next,
    idempotent: false,
    extras: { isFollowUpAnswer, activeQuestion: { ...current } },
  };
}

export function requestFollowUp(
  state: InterviewState,
  input: {
    prompt: string;
    questionOrder?: number;
    idempotencyKey?: string;
    now?: string;
  },
): TransitionResult<{ followUpCount: number; remainingFollowUps: number }> {
  const prompt = input.prompt.trim();
  if (prompt.length === 0) {
    throw new InterviewEngineError("EMPTY_RESPONSE", "Follow-up prompt cannot be empty");
  }

  if (hasProcessedKey(state, input.idempotencyKey)) {
    const active = getCurrentQuestion(state);
    const count = active?.followUpCount ?? 0;
    return {
      state: cloneState(state),
      idempotent: true,
      extras: {
        followUpCount: count,
        remainingFollowUps: Math.max(0, state.maxFollowUpsPerQuestion - count),
      },
    };
  }

  if (state.status !== "IN_PROGRESS") {
    throw new InterviewEngineError(
      "INVALID_TRANSITION",
      `Cannot ask follow-up while session status is ${state.status}`,
    );
  }

  if (input.questionOrder !== undefined) {
    assertCanAccessOrder(state, input.questionOrder);
  }

  const next = cloneState(state);
  const current = next.questions.find((q) => q.order === next.currentOrder);
  if (!current) {
    throw new InterviewEngineError("NO_ACTIVE_QUESTION", "No active question for follow-up");
  }

  if (current.status !== "ANSWERING" && current.status !== "ASKED") {
    throw new InterviewEngineError(
      "INVALID_TRANSITION",
      `Cannot ask follow-up when question ${current.order} status is ${current.status}`,
    );
  }

  if (current.followUpCount >= next.maxFollowUpsPerQuestion) {
    throw new InterviewEngineError(
      "FOLLOW_UP_LIMIT_REACHED",
      `Follow-up limit (${next.maxFollowUpsPerQuestion}) reached for question ${current.order}`,
    );
  }

  current.followUpCount += 1;
  current.status = "FOLLOW_UP";
  next.followUpHistory.push({
    questionOrder: current.order,
    prompt,
    ...(input.idempotencyKey ? { idempotencyKey: input.idempotencyKey } : {}),
    createdAt: input.now ?? new Date().toISOString(),
  });
  addProcessedKey(next, input.idempotencyKey);
  assertSingleActiveQuestionInvariant(next);

  return {
    state: next,
    idempotent: false,
    extras: {
      followUpCount: current.followUpCount,
      remainingFollowUps: Math.max(0, next.maxFollowUpsPerQuestion - current.followUpCount),
    },
  };
}

export function completeCurrentQuestion(
  state: InterviewState,
  input?: {
    questionOrder?: number;
    idempotencyKey?: string;
    now?: string;
    advanceImmediately?: boolean;
  },
): TransitionResult<{
  completedQuestion: EngineQuestionItem;
  round1JustCompleted: boolean;
  interviewCompleted: boolean;
  nextQuestion: EngineQuestionItem | null;
}> {
  const now = input?.now ?? new Date().toISOString();

  if (hasProcessedKey(state, input?.idempotencyKey)) {
    const completed =
      input?.questionOrder !== undefined
        ? state.questions.find((q) => q.order === input.questionOrder)
        : state.questions.find((q) => q.status === "COMPLETED");
    if (!completed) {
      throw new InterviewEngineError("NO_ACTIVE_QUESTION", "No completed question found");
    }
    return {
      state: cloneState(state),
      idempotent: true,
      extras: {
        completedQuestion: { ...completed },
        round1JustCompleted: false,
        interviewCompleted: state.status === "COMPLETED",
        nextQuestion: getCurrentQuestion(state),
      },
    };
  }

  if (state.status !== "IN_PROGRESS") {
    throw new InterviewEngineError(
      "INVALID_TRANSITION",
      `Cannot complete question while session status is ${state.status}`,
    );
  }

  if (input?.questionOrder !== undefined && state.currentOrder !== input.questionOrder) {
    const target = state.questions.find((q) => q.order === input.questionOrder);
    if (target && (target.status === "EVALUATED" || target.status === "COMPLETED")) {
      return {
        state: cloneState(state),
        idempotent: true,
        extras: {
          completedQuestion: { ...target },
          round1JustCompleted: false,
          interviewCompleted: false,
          nextQuestion: getCurrentQuestion(state),
        },
      };
    }
    assertCanAccessOrder(state, input.questionOrder);
  }

  const next = cloneState(state);
  const current = next.questions.find((q) => q.order === next.currentOrder);
  if (!current) {
    throw new InterviewEngineError("NO_ACTIVE_QUESTION", "No active question to complete");
  }

  if (current.status === "COMPLETED" || current.status === "EVALUATED") {
    return {
      state: next,
      idempotent: true,
      extras: {
        completedQuestion: { ...current },
        round1JustCompleted: false,
        interviewCompleted: next.status === "COMPLETED",
        nextQuestion: null,
      },
    };
  }

  if (!ACTIVE_QUESTION_STATUSES.has(current.status)) {
    throw new InterviewEngineError(
      "INVALID_TRANSITION",
      `Cannot complete question ${current.order} from status ${current.status}`,
    );
  }

  current.status = "COMPLETED";
  current.completedAt = now;
  addProcessedKey(next, input?.idempotencyKey);

  let round1JustCompleted = false;
  if (
    current.order === INTERVIEW_ENGINE_CONSTANTS.ROUND_1_QUESTION_COUNT &&
    next.round1CompletedAt === null
  ) {
    next.round1CompletedAt = now;
    round1JustCompleted = true;
  }

  const completion = getRoundCompletion(next);
  let nextQuestion: EngineQuestionItem | null = null;
  let interviewCompleted = false;

  if (completion.interviewComplete) {
    next.status = "COMPLETED";
    next.currentOrder = null;
    next.endedAt = now;
    interviewCompleted = true;
  } else if (input?.advanceImmediately !== false) {
    const candidateNext = next.questions.find((q) => q.order === current.order + 1);
    if (candidateNext) {
      candidateNext.status = "ASKED";
      candidateNext.askedAt = now;
      next.currentOrder = candidateNext.order;
      next.currentRound = candidateNext.round;
      nextQuestion = { ...candidateNext };
    }
  }

  assertSingleActiveQuestionInvariant(next);
  return {
    state: next,
    idempotent: false,
    extras: {
      completedQuestion: { ...current },
      round1JustCompleted,
      interviewCompleted,
      nextQuestion,
    },
  };
}

export function moveToNextQuestion(
  state: InterviewState,
  now: string = new Date().toISOString(),
): TransitionResult<{ activeQuestion: EngineQuestionItem }> {
  if (state.status !== "IN_PROGRESS") {
    throw new InterviewEngineError(
      "INVALID_TRANSITION",
      `Cannot move to next question while session status is ${state.status}`,
    );
  }

  const next = cloneState(state);
  const current = next.questions.find((q) => q.order === next.currentOrder);
  if (!current) {
    throw new InterviewEngineError("NO_ACTIVE_QUESTION", "No current question slot found");
  }

  if (ACTIVE_QUESTION_STATUSES.has(current.status)) {
    throw new InterviewEngineError(
      "INVALID_TRANSITION",
      `Question ${current.order} must be completed before advancing`,
    );
  }

  const nextSlot = next.questions.find((q) => q.order === current.order + 1);
  if (!nextSlot) {
    throw new InterviewEngineError("INVALID_TRANSITION", "No next question exists");
  }

  if (nextSlot.status !== "PENDING") {
    throw new InterviewEngineError(
      "QUESTION_ALREADY_COMPLETED",
      `Question ${nextSlot.order} cannot be re-activated from status ${nextSlot.status}`,
    );
  }

  nextSlot.status = "ASKED";
  nextSlot.askedAt = now;
  next.currentOrder = nextSlot.order;
  next.currentRound = nextSlot.round;

  assertSingleActiveQuestionInvariant(next);
  return { state: next, idempotent: false, extras: { activeQuestion: { ...nextSlot } } };
}

export function pauseInterview(
  state: InterviewState,
  now: string = new Date().toISOString(),
): TransitionResult {
  if (state.status === "PAUSED") {
    return { state: cloneState(state), idempotent: true, extras: {} };
  }
  if (state.status !== "IN_PROGRESS") {
    throw new InterviewEngineError(
      "INVALID_TRANSITION",
      `Cannot pause interview from status ${state.status}`,
    );
  }

  const next = cloneState(state);
  next.status = "PAUSED";
  next.pausedAt = now;
  return { state: next, idempotent: false, extras: {} };
}

export function resumeInterview(state: InterviewState): TransitionResult<{
  activeQuestion: EngineQuestionItem | null;
}> {
  if (state.status === "IN_PROGRESS") {
    return {
      state: cloneState(state),
      idempotent: true,
      extras: { activeQuestion: getCurrentQuestion(state) },
    };
  }
  if (state.status !== "PAUSED") {
    throw new InterviewEngineError(
      "INVALID_TRANSITION",
      `Cannot resume interview from status ${state.status}`,
    );
  }

  const next = cloneState(state);
  next.status = "IN_PROGRESS";
  next.pausedAt = null;
  assertSingleActiveQuestionInvariant(next);
  return {
    state: next,
    idempotent: false,
    extras: { activeQuestion: getCurrentQuestion(next) },
  };
}

export function endInterview(
  state: InterviewState,
  now: string = new Date().toISOString(),
): TransitionResult {
  if (state.status === "COMPLETED" || state.status === "ABANDONED") {
    return { state: cloneState(state), idempotent: true, extras: {} };
  }
  if (state.status !== "READY" && state.status !== "IN_PROGRESS" && state.status !== "PAUSED") {
    throw new InterviewEngineError(
      "INVALID_TRANSITION",
      `Cannot end interview from status ${state.status}`,
    );
  }

  const next = cloneState(state);
  next.status = "ABANDONED";
  next.endedAt = now;
  next.pausedAt = null;
  return { state: next, idempotent: false, extras: {} };
}

export function failInterview(
  state: InterviewState,
  reason: string,
  now: string = new Date().toISOString(),
): TransitionResult {
  if (state.status === "COMPLETED" || state.status === "ABANDONED") {
    throw new InterviewEngineError(
      "INVALID_TRANSITION",
      `Cannot mark terminal session (${state.status}) as failed`,
    );
  }
  const next = cloneState(state);
  next.status = "FAILED";
  next.failureReason = reason;
  next.endedAt = now;
  return { state: next, idempotent: false, extras: {} };
}

export function getRoundCompletion(state: InterviewState): RoundCompletionStatus {
  const round1Questions = state.questions.filter((q) => q.round === 1);
  const round2Questions = state.questions.filter((q) => q.round === 2);
  const round1CompletedCount = round1Questions.filter(
    (q) => q.status === "COMPLETED" || q.status === "EVALUATED",
  ).length;
  const round2CompletedCount = round2Questions.filter(
    (q) => q.status === "COMPLETED" || q.status === "EVALUATED",
  ).length;
  const totalQuestions = state.questions.length;
  const totalCompleted = round1CompletedCount + round2CompletedCount;

  return {
    round1CompletedCount,
    round1Total: round1Questions.length,
    round1Complete: round1Questions.length > 0 && round1CompletedCount === round1Questions.length,
    round2CompletedCount,
    round2Total: round2Questions.length,
    round2Complete: round2Questions.length > 0 && round2CompletedCount === round2Questions.length,
    totalCompleted,
    totalQuestions,
    interviewComplete: totalQuestions > 0 && totalCompleted === totalQuestions,
  };
}

export function isInterviewComplete(state: InterviewState): boolean {
  return state.status === "COMPLETED" || getRoundCompletion(state).interviewComplete;
}
