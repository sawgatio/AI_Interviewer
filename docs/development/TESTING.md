# Testing Guide

All automated tests run in `MOCK_MODE=true` without requiring live API keys or paid external calls.

## Commands

```bash
# Unit tests (no database required)
pnpm test

# Full suite including live PostgreSQL repository, REST API, agent, and 20-question reliability tests
DATABASE_URL="postgresql://interviewer:interviewer_dev_password@localhost:5433/ai_interviewer?schema=public" pnpm test

# Content validation
pnpm content:validate

# Static checks & builds
pnpm typecheck
pnpm lint
pnpm build
```

## Coverage Summary

- `packages/contracts` — Zod schema stripping & score bounds
- `packages/interview-content` — 8 modules / 20 questions validation, duplicate/round checks, DTO privacy stripping
- `packages/interview-engine` — full Q1–Q20 deterministic lifecycle, idempotency, skip protection, follow-up limits, pause/resume
- `apps/api` — health/404, PostgreSQL repositories, full REST API v1 lifecycle, Gemini ephemeral token isolation, agent tool gate & prompt isolation, evaluation score calibration, 20-question reliability/restart/concurrency test, security headers / `413` / `429` rate limit tests.
