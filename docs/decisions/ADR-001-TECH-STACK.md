# ADR-001: Technology Stack & Separate Evaluation Service

- **Status:** Accepted
- **Date:** 2026-12-23
- **Phase:** Phase 01 — Product Requirements and Architecture

---

## Context

The platform needs a browser-based voice interviewing experience, a strongly validated and persistent backend API, deterministic orchestration logic shared across tests and runtime, structured interview content, and trustworthy technical grading without leaking rubrics or API keys.

## Decision

1. **Monorepo with `pnpm` workspaces:**
   - `apps/web`: Next.js + TypeScript.
   - `apps/api`: Node.js + Express 5 + TypeScript.
   - `packages/contracts`: Zod schemas and shared DTOs.
   - `packages/interview-engine`: Pure TypeScript state machine.
   - `packages/interview-content`: Structured interview modules and validators.
2. **Persistence:** PostgreSQL managed via Prisma ORM (running locally in Docker Compose with a named volume due to the workspace's `ntfs3` filesystem).
3. **Validation & Logging:** Zod for all external inputs, env vars, tool arguments, and LLM outputs; `pino` for structured logs with correlation IDs.
4. **Testing:** Vitest (unit/integration), Supertest (API), and Playwright (end-to-end).
5. **Separate Evaluation Service:** Technical scoring and report generation live in an evaluation service decoupled from the live Realtime voice agent.

### Why a Separate Evaluation Service?

- **Rubric confidentiality:** Keeping grading criteria, expected signals, and ideal outlines out of the live voice agent's context eliminates accidental answer leakage during Realistic Mode.
- **Fair, calibrated scoring:** Grading runs on complete turn context (question + full answer + follow-ups) with structured JSON schema validation rather than hurried, mid-conversation estimates.
- **Model & cost flexibility:** A non-realtime reasoning/text model (or a deterministic mock evaluator in tests) can be tuned, versioned, and re-run independently of the voice model.
- **Auditability:** Storing evaluator model ID, prompt version, and transcript evidence makes scores reproducible and reviewable.
- **Clean failure isolation:** If grading fails temporarily, the live interview transcript and progression state are never lost.

## Consequences

- **Positive:** Strict TypeScript + Zod safety across packages, clean separation between UI/API/domain/content, mock-friendly testing with zero paid API dependency.
- **Trade-off:** Extra package boundaries and build/typecheck configuration in Phase 02.
- **Trade-off:** Separate evaluation adds a second LLM integration surface (mocked in CI and tests).
- **Mitigation:** Keep `packages/*` minimal and focused; pin mutually compatible versions verified against official docs in Phase 02. Do not introduce Redis or BullMQ in the MVP.
