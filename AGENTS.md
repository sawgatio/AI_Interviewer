# AGENTS.md — AI Backend Engineering Interviewer

These global engineering instructions apply to every implementation phase in this repository.

## Project Stack

- Frontend: Next.js + TypeScript (`apps/web`)
- Backend: Node.js + Express 5 + TypeScript (`apps/api`)
- Shared packages: `packages/contracts`, `packages/interview-engine`, `packages/interview-content`
- Database: PostgreSQL (Docker Compose named volume)
- ORM: Prisma
- Validation: Zod
- Logging: Pino
- Testing: Vitest, Supertest, Playwright
- Package manager: pnpm

## Engineering Constraints

1. Work exclusively on the current implementation phase.
2. Do not implement future phases prematurely.
3. Inspect the existing code before making changes.
4. Never invent APIs, package methods, or undocumented event names.
5. Consult current official documentation when integrating external APIs.
6. Prefer simple architecture over unnecessary abstractions.
7. Use TypeScript strictly (`strict: true`).
8. Validate external input with Zod.
9. Keep business logic separate from controllers. Never place Prisma queries directly inside Express controllers.
10. Never expose private API keys to the frontend (`NEXT_PUBLIC_*`, bundles, responses, or local storage).
11. Never expose evaluator-only information (expected answers, private rubrics, ideal solutions, scoring guidance, internal notes) to candidate-facing APIs or UI.
12. Avoid unnecessary dependencies.
13. Write tests alongside implementation.
14. Never silently remove existing functionality.
15. Do not introduce Redis or BullMQ unless a concrete requirement justifies them in a later phase.
16. Do not deploy or make external paid API calls without approval.
17. Do not invent missing interview questions when source HTML modules are absent.

## Git & Commit Discipline

Before beginning a phase:

- Run `git status --short`. Never overwrite pre-existing uncommitted work.

Before committing:

- Run the relevant tests.
- Run linting and type checking.
- Inspect the complete diff.
- Run `git diff --check`.
- Confirm no secrets are staged.
- Stage only files belonging to the current phase (never use `git add .` blindly).

Rules:

- One commit per completed phase.
- Never amend previous commits, rebase, force-push, or push without explicit permission.
- Do not commit broken work.
- Update `docs/implementation/STATUS.md` in each phase.

## Environment Notes

- This workspace resides on an `ntfs3` filesystem. Always use **named Docker volumes** for PostgreSQL `PGDATA` (never bind-mount `PGDATA` onto `ntfs3`).
- Keep mock mode working so automated tests and initial development run without live API keys.
