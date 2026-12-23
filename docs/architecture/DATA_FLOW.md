# Data Flow & Visibility Boundaries

- **Phase:** Phase 01 — Product Requirements and Architecture
- **Date:** 2026-12-23

---

## 1. Security & Visibility Zones

Every piece of data belongs to exactly one visibility zone. Mapping between zones happens explicitly on the backend using `packages/contracts` schemas.

| Zone | Accessible By | Allowed Data | Forbidden Data |
|---|---|---|---|
| **Candidate-Facing** | `apps/web` (browser), REST responses for candidate | Profile, selected modules, mode, round, question number, `candidatePrompt`, `context`, `codeSnippet`, transcript, own audio status, scores/feedback **only** when mode/checkpoint allows | Permanent API keys, `evaluationCriteria`, `expectedSignals`, `commonMisconceptions`, ideal solution outlines, internal interviewer notes, raw evaluator prompts |
| **Live Voice Agent Context** | OpenAI Realtime session (ephemeral) | Interviewer persona rules, target role & experience level, interview mode, current main question prompt, concise summary of prior answers/misconceptions, bounded follow-up guidance, restricted tool definitions | Permanent API keys, full 20-question bank ahead of time, full scoring rubrics, direct DB access, arbitrary SQL/backend endpoints |
| **Evaluator-Only (Backend)** | `EvaluationService` + Evaluation LLM | Candidate profile, experience level, question + context + code, relevant candidate answer & follow-up transcript, `evaluationCriteria`, `expectedSignals`, `commonMisconceptions` | Permanent credentials leaked into prompts/logs |
| **Persistence Layer** | `apps/api` repositories only | Full normalized entities in PostgreSQL | Direct access from browser or LLM |

---

## 2. Voice Session Initialization Flow

```mermaid
sequenceDiagram
    participant C as "Candidate Browser (apps/web)"
    participant A as "Backend API (apps/api)"
    participant DB as "PostgreSQL"
    participant O as "OpenAI Realtime API"

    C->>A: "POST /api/v1/interviews (config)"
    A->>DB: "Persist InterviewSession + 20 InterviewQuestion rows"
    DB-->>A: "Session ID (status: CREATED/READY)"
    A-->>C: "201 Created (Candidate-safe session DTO)"

    C->>C: "Request microphone permission & audio check"
    C->>A: "POST /api/v1/voice/sessions (sessionId)"
    A->>DB: "Validate session ownership & state"
    A->>O: "Request ephemeral session token (using backend OPENAI_API_KEY)"
    O-->>A: "Short-lived ephemeral client secret"
    A-->>C: "Ephemeral session credential + safe session config"

    C->>O: "WebRTC SDP Offer / Answer (ephemeral credential)"
    O-->>C: "Bidirectional Audio + Data Channel Active"
```

*Note: Exact OpenAI Realtime REST endpoint path, header format, and event names will be verified against current official documentation during Phase 07.*

---

## 3. Active Question, Follow-Up & Tool Invocation Flow

```mermaid
sequenceDiagram
    participant C as "Candidate"
    participant V as "Realtime Voice Agent"
    participant A as "Backend Tool Gate (apps/api)"
    participant E as "Interview Engine"
    participant DB as "PostgreSQL"
    participant EV as "Evaluation Service"

    V->>A: "Tool call: get_current_question(sessionId)"
    A->>DB: "Load session + active question attempt"
    A-->>V: "Question prompt (no rubric/expected answer)"
    V->>C: "Asks main question aloud"
    C->>V: "Speaks answer"

    V->>A: "Tool call: record_candidate_response(payload)"
    A->>A: "Zod validate + authorize against session"
    A->>E: "Validate transition (ASKED/ANSWERING -> ANSWERING)"
    E-->>A: "Accepted"
    A->>DB: "Transaction: insert TranscriptEntry + update attempt"
    A-->>V: "Recorded OK"

    alt Answer incomplete or contains misconception
        V->>A: "Tool call: request_follow_up(prompt)"
        A->>E: "Check follow-up limit & state (does NOT increment main Q count)"
        E-->>A: "Transition to FOLLOW_UP"
        A->>DB: "Persist follow-up record"
        A-->>V: "Approved"
        V->>C: "Asks adaptive follow-up"
    else Answer sufficiently covered
        V->>A: "Tool call: complete_current_question()"
        A->>E: "Validate transition (idempotent)"
        E-->>A: "Transition to EVALUATED/COMPLETED"
        A->>DB: "Transaction: mark question completed"
        A->>EV: "Evaluate completed question (private rubric + transcript)"
        EV->>DB: "Persist QuestionEvaluation (unique per question attempt)"
        EV-->>A: "Result (hidden in Realistic mode; returned in Practice mode)"
        A-->>V: "Proceed signal (next question / Round 1 checkpoint / finish)"
    end
```

---

## 4. Checkpoint & Final Report Flow

```mermaid
flowchart LR
    Q10["Question 10 Completed"] --> R1["Generate Round 1 Report (Score / 100)"]
    R1 --> DB1["Persist InterviewReport (ROUND_1)"]
    DB1 --> UI1["Display Round 1 Assessment"]
    UI1 --> Q11["Continue to Round 2 (Q11-Q20)"]

    Q20["Question 20 Completed"] --> RF["Generate Final Hiring Report (Score / 200)"]
    RF --> DB2["Persist InterviewReport (FINAL)"]
    DB2 --> UI2["Display Final Assessment & Recommendation"]
```

---

## 5. Evaluation Input / Output Separation

- **Inputs sent to Evaluation Service:**
  - Candidate profile & target experience level.
  - Main question prompt, context, and optional code snippet.
  - Candidate answer and related follow-up transcript entries (with speaker attribution).
  - Private `evaluationCriteria`, `expectedSignals`, and `commonMisconceptions`.
- **Outputs stored in PostgreSQL:**
  - Total score (`0..10`) and 5 dimension scores (`0..2` each): conceptual, technical depth, practical application, problem solving, communication.
  - `correctPoints`, `incorrectPoints`, `missingConcepts`, `evidence` (grounded in transcript), `misconceptions`, `hiringExpectation`, `confidence`.
  - Evaluator model identifier, prompt version, and timestamp for auditability.
- **Mode-gated exposure to `apps/web`:**
  - In **Realistic Mode**, `GET /api/v1/interviews/:id` and question endpoints omit per-question scores/feedback until the Round 1 (after Q10) or Final (after Q20) checkpoint.
  - In **Practice Mode**, per-question feedback and improvement suggestions become visible immediately after the question is evaluated.

---

## 6. Crash, Refresh & Disconnect Recovery Flow

1. **Browser refresh during active interview:** `apps/web` fetches `GET /api/v1/interviews/:id` and `GET /api/v1/interviews/:id/current-question` from PostgreSQL, restores exact round/question/transcript, and prompts the candidate to reconnect audio.
2. **Network/WebRTC drop:** Backend preserves session state (`IN_PROGRESS` or `PAUSED`). Reconnecting issues a fresh ephemeral voice credential tied to the same `sessionId`.
3. **Backend restart:** Zero critical interview state lives solely in process memory. All session state, question attempts, transcripts, and evaluations reload from PostgreSQL.
4. **Duplicate event / retried tool call:** Idempotency keys and database unique constraints ensure duplicate transcript writes or double question-completion calls return safely without corrupting state.
