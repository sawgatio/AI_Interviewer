import { describe, expect, it } from "vitest";
import {
  INTERVIEW_ENGINE_CONSTANTS,
  completeCurrentQuestion,
  createInterviewState,
  endInterview,
  getCurrentQuestion,
  getRoundCompletion,
  initializeQuestionSequence,
  isInterviewComplete,
  moveToNextQuestion,
  pauseInterview,
  recordCandidateResponse,
  requestFollowUp,
  resumeInterview,
  startInterview,
} from "./index.js";

function buildTwentyQuestions() {
  return Array.from({ length: INTERVIEW_ENGINE_CONSTANTS.TOTAL_QUESTIONS }, (_, i) => {
    const order = i + 1;
    const round = order <= 10 ? (1 as const) : (2 as const);
    return {
      id: `attempt-${order}`,
      questionId: `q-${order}`,
      round,
      order,
    };
  });
}

function createStartedState(maxFollowUpsPerQuestion = 2) {
  const created = createInterviewState({
    sessionId: "sess-1",
    mode: "REALISTIC",
    maxFollowUpsPerQuestion,
  });
  const ready = initializeQuestionSequence(created, buildTwentyQuestions()).state;
  return startInterview(ready, "2026-12-23T00:00:00.000Z").state;
}

describe("interview engine state machine", () => {
  it("runs a full deterministic 20-question interview across two rounds", () => {
    let state = createStartedState();
    expect(state.status).toBe("IN_PROGRESS");
    expect(state.currentRound).toBe(1);
    expect(getCurrentQuestion(state)?.order).toBe(1);

    for (let order = 1; order <= 20; order++) {
      expect(getCurrentQuestion(state)?.order).toBe(order);

      state = recordCandidateResponse(state, {
        content: `Answer for question ${order}`,
        questionOrder: order,
        idempotencyKey: `ans-${order}`,
      }).state;

      if (order === 1) {
        const fu = requestFollowUp(state, {
          prompt: "Can you elaborate on internal behavior?",
          idempotencyKey: "fu-1",
        });
        state = fu.state;
        expect(fu.extras.followUpCount).toBe(1);
        expect(getCurrentQuestion(state)?.order).toBe(1);

        const fuAns = recordCandidateResponse(state, {
          content: "Elaborated internal answer",
          idempotencyKey: "ans-1-fu",
        });
        state = fuAns.state;
        expect(fuAns.extras.isFollowUpAnswer).toBe(true);
      }

      const completed = completeCurrentQuestion(state, {
        questionOrder: order,
        idempotencyKey: `done-${order}`,
      });
      state = completed.state;

      if (order === 10) {
        expect(completed.extras.round1JustCompleted).toBe(true);
        expect(getRoundCompletion(state).round1Complete).toBe(true);
        expect(state.currentRound).toBe(2);
        expect(state.currentOrder).toBe(11);
      }
      if (order === 20) {
        expect(completed.extras.interviewCompleted).toBe(true);
        expect(isInterviewComplete(state)).toBe(true);
        expect(state.status).toBe("COMPLETED");
        expect(state.currentOrder).toBeNull();
      }
    }
  });

  it("handles duplicate answer submissions idempotently", () => {
    const state = createStartedState();
    const first = recordCandidateResponse(state, {
      content: "My answer",
      idempotencyKey: "dup-key",
    });
    const second = recordCandidateResponse(first.state, {
      content: "My answer",
      idempotencyKey: "dup-key",
    });

    expect(first.idempotent).toBe(false);
    expect(second.idempotent).toBe(true);
    expect(second.state.processedIdempotencyKeys).toHaveLength(1);
  });

  it("handles repeated question completion idempotently without skipping", () => {
    let state = createStartedState();
    state = recordCandidateResponse(state, { content: "Answer 1" }).state;

    const firstDone = completeCurrentQuestion(state, {
      questionOrder: 1,
      idempotencyKey: "complete-1",
    });
    const secondDoneByKey = completeCurrentQuestion(firstDone.state, {
      questionOrder: 1,
      idempotencyKey: "complete-1",
    });
    const secondDoneByOrder = completeCurrentQuestion(firstDone.state, {
      questionOrder: 1,
    });

    expect(firstDone.state.currentOrder).toBe(2);
    expect(secondDoneByKey.idempotent).toBe(true);
    expect(secondDoneByKey.state.currentOrder).toBe(2);
    expect(secondDoneByOrder.idempotent).toBe(true);
    expect(secondDoneByOrder.state.currentOrder).toBe(2);
  });

  it("prevents skipping questions and rejects invalid round assignments", () => {
    const state = createStartedState();
    expect(() =>
      recordCandidateResponse(state, { content: "Skipping!", questionOrder: 3 }),
    ).toThrow(/QUESTION_SKIP_NOT_ALLOWED|Cannot jump/);

    const created = createInterviewState({ sessionId: "bad-seq", mode: "PRACTICE" });
    const badItems = buildTwentyQuestions();
    badItems[10] = { ...badItems[10]!, round: 1 };
    expect(() => initializeQuestionSequence(created, badItems)).toThrow(/round 2/i);
  });

  it("enforces follow-up limits without incrementing the main question counter", () => {
    let state = createStartedState(2);
    state = recordCandidateResponse(state, { content: "Initial" }).state;
    state = requestFollowUp(state, { prompt: "Follow-up 1" }).state;
    state = recordCandidateResponse(state, { content: "FU1 answer" }).state;
    state = requestFollowUp(state, { prompt: "Follow-up 2" }).state;
    state = recordCandidateResponse(state, { content: "FU2 answer" }).state;

    expect(state.currentOrder).toBe(1);
    expect(() => requestFollowUp(state, { prompt: "Follow-up 3" })).toThrow(/limit/i);
  });

  it("pauses and resumes at the exact active question", () => {
    let state = createStartedState();
    state = recordCandidateResponse(state, { content: "Answer 1" }).state;
    state = completeCurrentQuestion(state, { questionOrder: 1 }).state;
    expect(state.currentOrder).toBe(2);

    const paused = pauseInterview(state);
    expect(paused.state.status).toBe("PAUSED");
    expect(() =>
      recordCandidateResponse(paused.state, { content: "Blocked while paused" }),
    ).toThrow(/PAUSED/);

    const resumed = resumeInterview(paused.state);
    expect(resumed.state.status).toBe("IN_PROGRESS");
    expect(resumed.extras.activeQuestion?.order).toBe(2);
  });

  it("supports explicit advance and early interview end", () => {
    let state = createStartedState();
    state = recordCandidateResponse(state, { content: "Answer 1" }).state;
    state = completeCurrentQuestion(state, {
      questionOrder: 1,
      advanceImmediately: false,
    }).state;
    expect(getCurrentQuestion(state)?.status).toBe("COMPLETED");

    state = moveToNextQuestion(state).state;
    expect(getCurrentQuestion(state)?.order).toBe(2);
    expect(getCurrentQuestion(state)?.status).toBe("ASKED");

    const ended = endInterview(state);
    expect(ended.state.status).toBe("ABANDONED");
    expect(endInterview(ended.state).idempotent).toBe(true);
  });
});
