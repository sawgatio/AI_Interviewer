# AI Backend Engineering Interviewer

A production-structured, voice-based backend engineering technical interviewing platform built as a `pnpm` TypeScript monorepo.

## Architecture Overview

- **`apps/web`** — Next.js 15 + React 19 + TypeScript frontend (Dashboard, Configure, Pre-interview Lobby, Live Interview Call Screen, Mode-Gated Report).
- **`apps/api`** — Express 5 + TypeScript backend (Zod-validated REST API v1, Prisma ORM, Pino structured logging, Gemini Live ephemeral-token voice provider, restricted agent tool gate, separate evaluation service).
- **`packages/contracts`** — Shared Zod schemas, enums, and candidate-safe DTOs.
- **`packages/interview-engine`** — Pure deterministic 20-question / 2-round interview state machine (zero AI or database dependency).
- **`packages/interview-content`** — 8 structured backend interview modules (20 questions: Round 1 Q1–Q10, Round 2 Q11–Q20) with validator and HTML import helper.

## Quick Start (Local Development)

```bash
# 1. Install dependencies
pnpm install

# 2. Start PostgreSQL (named Docker volume, host port 5433)
pnpm db:up

# 3. Copy environment templates (mock mode works with zero API keys)
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local

# 4. Run database migrations & seed the 8 modules (20 questions)
pnpm --filter @ai-interviewer/api exec prisma migrate deploy
pnpm db:seed

# 5. Start API (http://localhost:4000) and Web (http://localhost:3000)
pnpm dev
```

## Key Commands

| Command | Purpose |
|---|---|
| `pnpm dev` | Run `apps/api` and `apps/web` concurrently |
| `pnpm build` | Build all packages, API, and Next.js production bundle |
| `pnpm typecheck` | Run strict TypeScript typechecking across all workspaces |
| `pnpm lint` | Run ESLint across the monorepo |
| `pnpm test` | Run Vitest unit & integration suites |
| `pnpm content:validate` | Validate structured interview modules & question ordering |
| `pnpm db:up` / `pnpm db:down` | Start / stop PostgreSQL Docker Compose container |
| `pnpm db:seed` | Idempotently seed interview modules & questions |

## Documentation

- Architecture: [`docs/architecture/`](docs/architecture/)
- Decisions (ADRs): [`docs/decisions/`](docs/decisions/)
- Setup: [`docs/setup/`](docs/setup/)
- Development: [`docs/development/`](docs/development/)
- Operations, Security & Privacy: [`docs/operations/`](docs/operations/)
- Implementation Status: [`docs/implementation/STATUS.md`](docs/implementation/STATUS.md)

## Known Limitations & Production Notes

- **Single-instance rate limiter:** Current rate limiter is in-memory; introduce Redis if horizontally scaling across multiple API instances (Phase 14).
- **Content provenance:** Original HTML source modules were absent during Phase 00; the 8 default modules in `packages/interview-content` are freshly authored and can be replaced once legacy HTML modules are imported.
- **No raw audio retention:** Structured text transcripts are persisted only with session consent; raw audio streams are not saved.
- **Live Gemini model availability:** Model IDs are configurable via `GEMINI_LIVE_MODEL` and `GEMINI_EVAL_MODEL` in `apps/api/.env`.
