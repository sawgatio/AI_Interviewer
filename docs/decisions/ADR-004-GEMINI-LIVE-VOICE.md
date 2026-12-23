# ADR-004: Gemini Live API Adaptation (Voice & Evaluation)

- **Status:** Accepted
- **Date:** 2026-12-23
- **Phase:** Phase 07 — Realtime Voice Integration
- **Supersedes (transport detail in):** [`ADR-002`](ADR-002-VOICE-ARCHITECTURE.md)

---

## Context

The initial architecture baseline specified OpenAI Realtime API over WebRTC. During implementation, the repository owner confirmed they currently hold a **Gemini API key** (`GEMINI_API_KEY`) and no OpenAI API key.

## Decision

1. Keep the backend **provider-agnostic** via `VoiceProvider` (Phase 07) and `EvaluationProvider` (Phase 10) interfaces, with `mock` mode always available for CI and zero-cost local development.
2. Implement **`GeminiLiveVoiceProvider`** using the official `@google/genai` SDK (`ai.authTokens.create(...)` on `v1alpha`) to mint **short-lived, single-use ephemeral tokens** strictly on `apps/api`.
3. Connect the browser directly to Gemini's constrained WebSocket endpoint (`BidiGenerateContentConstrained?access_token=...`) for bidirectional low-latency audio streaming without ever exposing `GEMINI_API_KEY` to `apps/web`.
4. Use **`GeminiEvaluationProvider`** (Phase 10) with `responseMimeType: "application/json"` and strict Zod validation on the backend for separate post-question technical grading.
5. Make model IDs configurable (`GEMINI_LIVE_MODEL`, `GEMINI_EVAL_MODEL`, `GEMINI_VOICE_NAME`) so operators can switch to whichever Gemini models their Google AI Studio account enables.

## Consequences

- **Positive:** Matches the available `GEMINI_API_KEY` credential while preserving full mock mode and permanent-key isolation.
- **Trade-off:** Uses browser WebSocket + Web Audio PCM16 streaming instead of WebRTC SDP negotiation (slightly more manual audio buffering/resampling in `apps/web/src/lib/voice-client.ts`).
- **Security preserved:** `GEMINI_API_KEY` stays strictly server-side; ephemeral tokens expire quickly and lock the model/audio modality.
