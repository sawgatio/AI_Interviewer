# System Architecture — AI Backend Engineering Interviewer

- **Phase:** Phase 01 — Product Requirements and Architecture
- **Date:** 2026-12-23
- **Status:** Proposed baseline (no application code implemented yet)

---

## 1. Product Requirements

The platform conducts realistic, voice-based backend engineering interviews in the browser, tracks persistent session state, evaluates candidate answers separately from live conversation, and produces hiring-style assessments.

### Functional Requirements

| ID | Requirement | Description |
|---|---|---|
| PR-01 | Candidate profile configuration | Create and update candidate profiles (name/identifier, target background, metadata). |
| PR-02 | Target position selection | Select the backend role being interviewed for. |
| PR-03 | Experience-level selection | Select target seniority/experience level to calibrate follow-ups and evaluation context. |
| PR-04 | Interview mode selection | Choose between **Realistic Interview Mode** and **Practice Mode**. |
| PR-05 | Backend module selection | Choose which structured backend interview modules compose the session. |
| PR-06 | Start voice interview | Request microphone permission, run connection checks, and start a browser WebRTC voice session. |
| PR-07 | Adaptive follow-up questions | Ask context-aware follow-ups driven by what the candidate actually explained, omitted, or got wrong. |
| PR-08 | Persistent interview state | Persist session state, round, active question, follow-up history, and timestamps in PostgreSQL so restarts/refreshes do not lose progress. |
| PR-09 | Transcript capture | Persist structured speaker turns (interviewer, candidate, timestamps, linked question attempt) with consent controls. |
| PR-10 | Question progression | Enforce a strict 20-question, two-round sequence (Q1–Q10 Round 1, Q11–Q20 Round 2) with backend-owned transitions. |
| PR-11 | Per-question evaluation | Score each completed main question out of 10 across five 2-mark dimensions using a separate evaluator. |
| PR-12 | Round 1 assessment | Generate a Round 1 summary report (out of 100) after question 10. |
| PR-13 | Final hiring assessment | Generate a comprehensive final hiring report (out of 200) with recommendation after question 20. |
| PR-14 | Interview history | List and reopen previous interviews, transcripts, and reports. |
| PR-15 | Report generation | Render structured Round 1 and final reports with strengths, weaknesses, misconceptions, evidence, and improvement plans. |

### Interview Modes

| Capability | Realistic Interview Mode | Practice Mode |
|---|---|---|
| Interviewer persona | Acts strictly like an actual backend interviewer | Acts like an interviewer while surfacing coaching after completed questions |
| Live scores during interview | **Hidden** | Shown after each completed main question |
| Expected answers / solutions | **Never revealed** | Weaknesses and suggested improvements available post-question |
| Adaptive cross-questioning | Enabled | Enabled |
| Round 1 assessment | Shown after Question 10 | Shown after Question 10 (plus per-question history) |
| Final evaluation | Shown after Question 20 | Shown after Question 20 |
| Private rubric / evaluator notes | **Never exposed to candidate** | **Never exposed to candidate** |

### Non-Functional Requirements

- **Security:** Permanent AI provider API keys stay strictly on the backend. Evaluator-only content never crosses into candidate-facing API responses or the frontend bundle.
- **Reliability:** State transitions are idempotent and transactional in PostgreSQL. Duplicate requests or model tool calls cannot skip questions or duplicate evaluations.
- **Testability:** Full mock mode (mock voice provider + mock evaluator) allows automated CI and local development without any live API key or paid API calls.
- **Privacy:** Explicit microphone permission before capture, explicit consent before retaining transcripts, no raw audio retention by default, and interview deletion support.
- **Observability:** Structured logging (`pino`) with correlation IDs; no secrets or unrestricted raw transcript dumps in logs.

---

## 2. High-Level System Architecture

```mermaid
flowchart TB
    subgraph Browser["Frontend - apps/web (Next.js + TypeScript)"]
        UI["Interview UI, Lobby, Transcript & Reports"]
        Audio["WebRTC Audio Client (Mic / Speaker)"]
    end

    subgraph Backend["Backend - apps/api (Express 5 + TypeScript)"]
        REST["Validated REST API (Zod + Middleware)"]
        Orch["Interview Orchestrator & Tool Authorization"]
        VoiceSvc["Voice Session Service (Ephemeral Token Minting)"]
        EvalSvc["Separate Evaluation Service (Scoring & Reports)"]
        Repo["Repository Layer (Prisma)"]
    end

    subgraph Packages["Shared Monorepo Packages"]
        Contracts["packages/contracts (Zod Schemas & Types)"]
        Engine["packages/interview-engine (Pure State Machine)"]
        Content["packages/interview-content (Structured Modules)"]
    end

    subgraph Data["Persistence & External Providers"]
        PG["PostgreSQL (Source of Truth)"]
        Realtime["OpenAI Realtime API (WebRTC)"]
        EvalLLM["Evaluation LLM Provider (Non-Realtime)"]
    end

    UI -->|"HTTPS REST (No API keys)"| REST
    Audio <-->|"WebRTC Audio & Events (Ephemeral Credential)"| Realtime
    REST --> Orch
    REST --> VoiceSvc
    REST --> EvalSvc
    Orch --> Engine
    Orch --> Content
    Orch --> Repo
    EvalSvc --> Content
    EvalSvc --> Repo
    EvalSvc -->|"Server-side only (Full Rubric + Transcript)"| EvalLLM
    VoiceSvc -->|"Server-side only (Permanent API Key)"| Realtime
    Repo <-->|"Transactions & Constraints"| PG
    UI -.->|"Shared types/schemas"| Contracts
    REST -.->|"Shared types/schemas"| Contracts
```

---

## 3. Monorepo Layout & Component Responsibilities

```text
backend-interviewer/
├── apps/
│   ├── web/                  # Next.js + TypeScript frontend
│   └── api/                  # Express 5 + TypeScript backend
├── packages/
│   ├── contracts/            # Shared API DTOs, Zod schemas, enums, error shapes
│   ├── interview-engine/     # Deterministic interview state machine & rules
│   └── interview-content/    # Structured interview modules + validation scripts
├── docs/
│   ├── architecture/
│   ├── implementation/
│   ├── decisions/
│   └── audit/
├── .agents/
│   └── skills/               # phase-checkpoint skill (added in Phase 02)
├── AGENTS.md                 # Global engineering rules (added in Phase 02)
├── docker-compose.yml        # Local PostgreSQL (named volume for ntfs3 safety)
├── pnpm-workspace.yaml
└── package.json
```

### Responsibility Boundaries

| Component | Owns | Must NOT Own |
|---|---|---|
| `apps/web` | Interview configuration UI, pre-interview lobby, microphone permissions, WebRTC peer connection, live call controls, transcript display, progress indicator, reports, history views | Permanent API keys, state-transition decisions, rubric data, direct DB access |
| `apps/api` | Auth/ownership checks, Zod request validation, REST endpoints, voice session initialization, restricted agent tool authorization, evaluation dispatch, structured logging, error handling | Business state rules duplicated inside Express controllers, raw Prisma calls inside controllers |
| `packages/interview-engine` | Session and question state transitions, round boundaries (Q1–Q10, Q11–Q20), follow-up accounting, pause/resume rules, idempotency checks | HTTP, Express, Prisma, OpenAI SDK, or UI concerns |
| `packages/interview-content` | Structured modules, question metadata, candidate-visible prompts, private rubrics/signals/misconceptions, schema & import validation | Runtime session state or database writes |
| `packages/contracts` | Shared Zod request/response schemas, visibility-segregated DTOs (`CandidateQuestionDTO` vs `EvaluatorQuestionInput`), standard API error envelope | Business logic or secret fields |
| Evaluation Service (`apps/api/src/modules/evaluations` + `reports`) | Per-question scoring (5×2 = 10), Round 1 report (100), Final report (200), strict output validation, prompt/model version tracking, evidence grounding | Live audio generation or direct control over active question progression |

---

## 4. Key Architectural Decisions (Summary)

Full rationale lives in [`docs/decisions/`](../decisions/).

1. **WebRTC for browser voice** ([`ADR-002`](../decisions/ADR-002-VOICE-ARCHITECTURE.md)): Low-latency bidirectional audio directly between the browser and the OpenAI Realtime API using short-lived server-minted ephemeral credentials.
2. **Separate evaluation service** ([`ADR-001`](../decisions/ADR-001-TECH-STACK.md)): Keeps the live interviewer free of private rubric details and scoring pressure, allows stronger/cheaper non-realtime reasoning models for grading, and produces auditable structured JSON with transcript evidence.
3. **PostgreSQL as initial source of truth** ([`ADR-003`](../decisions/ADR-003-INTERVIEW-STATE.md)): Provides ACID transactions, unique constraints, and crash-safe persistence without premature Redis or BullMQ infrastructure.
4. **Backend-owned interview progression** ([`ADR-003`](../decisions/ADR-003-INTERVIEW-STATE.md)): The voice model requests actions through a narrow, Zod-validated backend tool surface; `packages/interview-engine` validates and persists every transition. The model cannot skip questions, double-complete questions, or access the database directly.
5. **Strict credential & rubric isolation**:
   - Permanent API keys (`OPENAI_API_KEY`, evaluation provider keys) live only in `apps/api` environment variables.
   - `apps/web` receives only short-lived ephemeral session credentials for WebRTC setup.
   - Candidate-facing DTOs strip `evaluationCriteria`, `expectedSignals`, `commonMisconceptions`, ideal answers, and interviewer-only notes at the type/schema/mapper boundary.
6. **HTML content migration plan**:
   - Source HTML files discovered before Phase 03 will remain untouched as archived reference material.
   - A repeatable import script (`packages/interview-content/scripts/import-html.ts`) will extract headings, prompts, scenarios, code snippets, follow-ups, difficulty, and rubrics into validated JSON modules.
   - Automated validation (`validate-content.ts`) will fail on missing/duplicate IDs, bad ordering, invalid rounds/difficulties, or missing evaluation criteria.
   - **Current gap:** As documented in [`CONTENT_GAP_ANALYSIS.md`](../audit/CONTENT_GAP_ANALYSIS.md), 0 HTML modules currently exist in the workspace; migration starts once source files are supplied.
7. **Crash & restart recovery**:
   - Because session state, question attempts, transcripts, and evaluations are persisted transactionally in PostgreSQL, restarting `apps/api` or refreshing `apps/web` reconstructs the exact active round, question, follow-up count, and transcript from the database.
   - Only an active WebRTC transport needs re-establishment on reconnect; the interview progress itself survives.

---

## 5. Deliberately Postponed (Out of MVP Scope)

To avoid over-engineering, the following items are deferred to **Optional Phase 14** until a concrete requirement justifies them:

- Redis (distributed caching, pub/sub, or ephemeral session coordination).
- BullMQ or external job queues for async report generation.
- Telephony / SIP integration for PSTN phone interviews.
- Multi-provider voice or evaluation abstraction layers beyond clean mock + primary provider interfaces.
- Live coding IDE and isolated code execution sandbox.
- Custom company-specific module authoring UI and cross-cohort analytics dashboards.
- Automated cloud deployment, Kubernetes, or multi-region scaling.
