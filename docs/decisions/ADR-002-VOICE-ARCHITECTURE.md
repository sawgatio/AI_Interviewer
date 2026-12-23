# ADR-002: Realtime Browser Voice Architecture (WebRTC)

- **Status:** Accepted
- **Date:** 2026-12-23
- **Phase:** Phase 01 — Product Requirements and Architecture

---

## Context

A realistic technical interview requires natural turn-taking, low latency, interruption handling (barge-in), and clean microphone/speaker controls directly in the browser—without exposing permanent OpenAI API keys or forcing raw PCM streaming through the Express backend.

## Decision

1. Use **WebRTC** directly between the browser (`apps/web`) and the **OpenAI Realtime API** for live bidirectional audio and realtime session events.
2. Mint **short-lived ephemeral session credentials** exclusively on the backend (`apps/api`) using the permanent `OPENAI_API_KEY`, after validating session ownership and state.
3. Provide a **mock voice provider** interface from Phase 07 onward so local development and automated CI run without an API key or paid calls.
4. Do **not** retain raw audio by default. Only structured transcripts (with explicit user consent) are persisted in PostgreSQL.

### Why WebRTC Over Relaying Audio Through Express WebSockets?

- **Lower latency & better media handling:** Browser-native WebRTC handles Opus encoding/decoding, jitter buffering, echo cancellation, noise suppression, and packet-loss recovery natively.
- **Simpler backend scaling:** Express does not become a stateful binary audio proxy for every live interview call.
- **Credential safety preserved:** Ephemeral credentials keep the permanent API key strictly server-side while still letting the browser connect directly to the media edge.

### Credential Protection Rules

- `OPENAI_API_KEY` is never prefixed with `NEXT_PUBLIC_`, never returned in HTTP responses, never bundled into client JavaScript, and never stored in `localStorage`/`sessionStorage`.
- Ephemeral credentials are minted per validated interview session and have short lifetimes.
- Permanent deletion/cleanup endpoint (`DELETE /api/v1/voice/sessions/:id`) marks backend voice sessions closed.

## Consequences

- **Positive:** Natural voice responsiveness, built-in browser audio ergonomics, minimal backend media load.
- **Trade-off:** Requires evaluating the official OpenAI Realtime API docs (direct WebRTC vs official Agents SDK) in Phase 07 so no undocumented event names or deprecated auth flows are used.
- **Trade-off:** Browser microphone access requires `localhost` during development or HTTPS in deployed environments.
- **Trade-off:** Server-side tool authorization and event correlation must be designed carefully so the voice agent cannot bypass backend interview rules (addressed in Phase 08).
