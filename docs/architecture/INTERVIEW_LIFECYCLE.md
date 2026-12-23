# Interview Lifecycle & State Machine

- **Phase:** Phase 01 — Product Requirements and Architecture
- **Date:** 2026-12-23

---

## 1. Session Lifecycle States

```mermaid
stateDiagram-v2
    [*] --> CREATED
    CREATED --> READY: "Initialize 20-question sequence"
    READY --> IN_PROGRESS: "Start interview"
    IN_PROGRESS --> PAUSED: "Candidate pauses / disconnect pause"
    PAUSED --> IN_PROGRESS: "Resume from active question"
    IN_PROGRESS --> COMPLETED: "Question 20 completed & finalized"
    IN_PROGRESS --> ABANDONED: "Candidate ends early / timeout"
    PAUSED --> ABANDONED: "Candidate ends early / expiration"
    READY --> ABANDONED: "Cancelled before start"
    IN_PROGRESS --> FAILED: "Unrecoverable system failure"
    READY --> FAILED: "Initialization failure"
    COMPLETED --> [*]
    ABANDONED --> [*]
    FAILED --> [*]
```

### Session State Definitions

| State | Meaning | Allowed Outgoing Transitions |
|---|---|---|
| `CREATED` | Session record created from configuration, before question sequence validation | `READY`, `FAILED`, `ABANDONED` |
| `READY` | 20 questions assigned (Round 1: Q1–Q10, Round 2: Q11–Q20); waiting to start | `IN_PROGRESS`, `ABANDONED`, `FAILED` |
| `IN_PROGRESS` | Active interview; exactly one main question is active | `PAUSED`, `COMPLETED`, `ABANDONED`, `FAILED` |
| `PAUSED` | Temporarily paused; remembers exact active question and follow-up count | `IN_PROGRESS`, `ABANDONED` |
| `COMPLETED` | All 20 main questions completed and final report eligible/generated | Terminal |
| `ABANDONED` | Ended prematurely or expired before Q20 completion | Terminal |
| `FAILED` | Unrecoverable technical error recorded with diagnostic metadata | Terminal |

---

## 2. Main Question Attempt States

Each of the 20 main questions in a session tracks its own lifecycle state independently of follow-up turns.

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> ASKED: "Activated as current main question"
    ASKED --> ANSWERING: "First candidate response recorded"
    ANSWERING --> FOLLOW_UP: "Adaptive follow-up requested (within limit)"
    FOLLOW_UP --> ANSWERING: "Candidate answers follow-up"
    ANSWERING --> EVALUATED: "Question completed & evaluation stored"
    ASKED --> EVALUATED: "Explicit skip/no-answer closure only if allowed by policy"
    EVALUATED --> COMPLETED: "Finalized & ready to advance"
    COMPLETED --> [*]
```

*Note: If evaluation runs synchronously right after completion or briefly fails/retries, `COMPLETED` tracks logical question progression while evaluation status can be stored cleanly on the `QuestionEvaluation` record (decided precisely in Phase 04/05).*

---

## 3. Core Invariants (Enforced by `packages/interview-engine`)

1. **Single active main question:** At any moment in `IN_PROGRESS` or `PAUSED`, at most **one** main question is active (`ASKED`, `ANSWERING`, or `FOLLOW_UP`).
2. **Strict round boundaries:**
   - Round 1 contains main questions `1–10`.
   - Round 1 assessment checkpoint triggers immediately after Question `10` is completed (before Question `11` begins).
   - Round 2 contains main questions `11–20`.
   - Final interview completion triggers immediately after Question `20` is completed.
3. **Follow-ups do not increment question count:** An adaptive follow-up stays attached to the active main question attempt and respects a configurable maximum follow-up limit (cost/loop safeguard).
4. **No backtracking or re-activation:** Once a main question reaches `EVALUATED` or `COMPLETED`, it cannot become active again.
5. **No arbitrary skipping:** Neither the frontend nor the voice agent may jump from Question `N` to `N+2` or jump to Round 2 early.
6. **Idempotency:** Repeated `start`, `pause`, `resume`, `record_response`, or `complete_question` calls with the same state/idempotency key must not produce duplicate transitions, duplicate follow-up records, or duplicate evaluations.
7. **Deterministic pause/resume:** Pausing freezes the active question attempt and transcript position; resuming returns the candidate to that exact question (not restarting Q1 or advancing to the next question).
8. **AI independence:** The entire state machine runs deterministically in unit tests with zero AI provider or network dependency.

---

## 4. Round 1 Checkpoint Transition

When Question 10 completes:
- Session remains in `IN_PROGRESS` (or briefly pauses at a `ROUND_1_REVIEW` boundary / flag tracked on the session in Phase 05 so the candidate can view the Round 1 report before continuing).
- `EvaluationService` aggregates Q1–Q10 evaluations into the Round 1 report (`/ 100`).
- Candidate explicitly proceeds (or resumes) into Round 2, activating Question 11.

---

## 5. Failure & Edge-Case Handling

| Scenario | Expected Lifecycle Behavior |
|---|---|
| Duplicate answer submission | Deduplicated by idempotency key / request ID; single transcript entry retained |
| Duplicate `complete_question` call | Second call returns existing completed result without advancing twice or double-evaluating |
| Voice model attempts to skip ahead | Backend rejects tool call with structured validation error; active question unchanged |
| Excessive follow-up attempts | Backend enforces configured max follow-ups per question; returns limit-reached signal to wrap up |
| Evaluation LLM temporarily fails | Question completion persists safely; evaluation failure is logged with correlation ID and marked retryable without losing candidate transcript |
| Browser disconnects mid-answer | Session retains active question and all persisted transcript entries; reconnect resumes cleanly |
| Session timeout / early end | Transitions to `ABANDONED`, records `endedAt`, preserves transcript and any completed evaluations for partial history |
