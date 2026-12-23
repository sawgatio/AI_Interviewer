# Implementation Roadmap

- **Phase:** Phase 01 — Product Requirements and Architecture
- **Date:** 2026-12-23

---

## Delivery Strategy

Build vertically and deterministically: establish workspace foundations, content contracts, persistence, pure state machine, and REST API **before** wiring Realtime voice, frontend polish, evaluation LLM calls, and hardening. Mock providers allow every automated test to run without live API keys.

```mermaid
flowchart LR
    P00["P00 Audit"] --> P01["P01 Architecture"]
    P01 --> P02["P02 Scaffolding"]
    P02 --> P03["P03 Content Migration"]
    P03 --> P04["P04 Database"]
    P04 --> P05["P05 Interview Engine"]
    P05 --> P06["P06 REST API"]
    P06 --> P07["P07 Realtime Voice"]
    P07 --> P08["P08 Voice Orchestration"]
    P08 --> P09["P09 Frontend UI"]
    P09 --> P10["P10 Evaluation & Reports"]
    P10 --> P11["P11 E2E & Reliability"]
    P11 --> P12["P12 Security & Observability"]
    P12 --> P13["P13 Docs & Release"]
    P13 -.-> P14["P14 Optional Scaling"]
```

## Phase Breakdown & Gates

| Phase | Goal | Key Exit Criteria | Current Blocker / Risk |
|---|---|---|---|
| **00** | Project Audit & Environment Discovery | Workspace audited, env checked, docs committed (`8ec6558`) | Done |
| **01** | Product Requirements & Architecture | Architecture, data flow, lifecycle, ADRs, roadmap committed | In progress |
| **02** | Foundation & Project Scaffolding | pnpm workspace, `apps/*`, `packages/*`, TS/ESLint/Prettier, Docker Compose Postgres (named volume), `AGENTS.md`, `phase-checkpoint` skill, mock mode | Verify `pnpm` v12 compatibility & `ntfs3` behavior |
| **03** | HTML Interview Module Migration | Structured JSON modules, import & validation scripts, candidate vs evaluator split, gap report | **Blocked:** 0 HTML modules in workspace — must be provided first |
| **04** | Database Design & Persistence | Prisma schema, migrations, repositories, transaction & uniqueness tests | Ensure Postgres uses named Docker volume |
| **05** | Core Interview Engine | Pure deterministic state machine covering Q1–Q20, Round 1/2, follow-ups, pause/resume, idempotency | Must have 0 OpenAI dependency |
| **06** | Express API & Backend Contracts | Validated versioned REST API, error middleware, logging, CORS, health check | Ownership checks + mode-gated responses |
| **07** | Realtime Voice Integration | Verified OpenAI Realtime WebRTC session creation + mock voice provider; audio connect/mute/disconnect | Check latest official OpenAI docs before coding |
| **08** | Voice Agent & Orchestration | Restricted server-side tools wired to Interview Engine; adaptive follow-ups; no skipping | Tool authorization & loop/cost limits |
| **09** | Frontend Interview Experience | Dashboard, config, lobby, live call screen, summary/history views | No leaked rubrics; accessible controls |
| **10** | Evaluation Engine & Hiring Reports | Separate 5×2=10 scorer, Round 1 (`/100`) & Final (`/200`) reports, evidence grounding, mode gating | Align experience-level rubrics with actual content |
| **11** | E2E Testing & Reliability | Vitest/Supertest/Playwright suite, concurrency & failure-recovery tests (mocked) | No live API keys in CI |
| **12** | Security, Privacy & Observability | Rate limits, size limits, headers, consent/retention/deletion, correlation IDs, cost caps | Prompt-injection & tool-auth tests |
| **13** | Documentation & Release Readiness | Setup/dev/ops guides, Dockerfiles, verification checklist, final release report | No auto-deployment |
| **14** | Optional Scaling & Extensions | Redis, BullMQ, telephony/SIP, code sandbox, multi-provider, analytics | Post-MVP only when justified |

## Sequencing Note on Phase 03 HTML Modules

If the HTML modules are not ready immediately after Phase 02, confirm whether to pause at Phase 03 until supplied or explicitly decide on the source location before starting Phase 03. No invented interview questions will be silently added.
