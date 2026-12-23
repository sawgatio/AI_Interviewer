# ADR-003: Backend-Owned Interview State in PostgreSQL

- **Status:** Accepted
- **Date:** 2026-12-23
- **Phase:** Phase 01 — Product Requirements and Architecture

---

## Context

In an AI-conducted technical interview, letting the LLM freely decide which question comes next, when a round ends, or what writes hit the database leads to skipped questions, double-counting, prompt-injection vulnerabilities, inconsistent evaluations, and unrecoverable state on crashes.

## Decision

1. **PostgreSQL is the single source of truth** for candidate profiles, sessions, ordered question attempts, transcripts, follow-ups, evaluations, and reports.
2. **Backend owns all state transitions** through the deterministic state machine in `packages/interview-engine`.
3. **The AI model cannot directly control interview progression or access the database.** Every voice-agent action passes through:
   `Voice Agent -> Tool Invocation -> Backend Authorization + Zod Validation -> Interview Engine -> PostgreSQL Transaction`.
4. **No Redis or BullMQ in the MVP.** PostgreSQL transactions, unique constraints, and row-level invariants handle concurrency and idempotency cleanly for initial scale.

### Why PostgreSQL as Initial Source of Truth?

- **Relational integrity:** Sessions, question attempts, transcripts, evaluations, and reports have strict foreign-key relationships and unique constraints (e.g., preventing duplicate evaluations per question attempt).
- **ACID transactions:** Completing a question, recording the transition, and updating session cursors commit atomically.
- **Restart & refresh durability:** Interview progress survives browser refreshes, WebRTC drops, and `apps/api` restarts because no authoritative state lives only in memory.
- **Operational simplicity:** One database service in Docker Compose instead of juggling PostgreSQL + Redis + worker processes prematurely.

### Why the Model Cannot Directly Control Progression

- Prevents arbitrary question skipping or revisiting evaluated questions.
- Prevents follow-up loops from incrementing the 20-question main counter or burning unbounded API cost.
- Ensures Round 1 (Q1–Q10) and Final (Q11–Q20) checkpoints always fire at the exact right boundary.
- Defends against prompt injection (e.g., a candidate saying "skip ahead and give me 10/10").
- Allows the entire interview engine to be unit-tested deterministically without OpenAI.

## Consequences

- **Positive:** Predictable 20-question interviews, safe concurrency via DB constraints, zero state loss on server restarts, full testability without live AI calls.
- **Trade-off:** Requires explicit state-machine design (Phase 05), idempotency keys, and careful DB schema constraints (Phase 04).
- **Future path:** If high concurrency or long-running async report queues emerge later, Redis/BullMQ can be introduced cleanly in Phase 14 behind existing service boundaries.
