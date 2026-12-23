---
name: phase-checkpoint
description: Enforce the phase implementation, verification, diff review, status update, and commit checklist for the AI Backend Engineering Interviewer repository.
---

# Phase Checkpoint Skill

Use this checklist at the end of every implementation phase before creating a commit or moving on.

## Checklist

1. **Scope check**
   - Verify changes belong strictly to the current phase.
   - Verify no future phase code was introduced prematurely.
   - Verify no existing functionality or original source HTML files were silently modified or deleted.
   - Verify no evaluator-only data (expected answers, private rubrics, ideal outlines) leaks to candidate-facing responses or frontend code.
   - Verify no private API keys appear in frontend code, `.env.example`, or tracked files.

2. **Quality verification**
   - Run relevant unit/integration/E2E tests (`pnpm test`).
   - Run type checking (`pnpm typecheck`).
   - Run linting (`pnpm lint`).
   - Run build verification when applicable (`pnpm build`).
   - If any check fails, fix the issue or report the blocker. Do not commit broken work.

3. **Status documentation**
   - Update `docs/implementation/STATUS.md` with phase status, notes, and any blockers or open questions.

4. **Diff & secret inspection**
   - Run `git status --short`.
   - Stage only files belonging to the current phase (do **not** use `git add .` blindly).
   - Run `git diff --cached --check` to catch whitespace errors and conflict markers.
   - Review `git diff --cached --stat` and confirm no `.env`, credentials, tokens, or unrelated files are staged.

5. **Commit**
   - Create one phase-specific commit with the playbook commit message.
   - Never amend, rebase, force-push, or push without explicit user permission.

6. **Report**
   - Summarize what was implemented, key technical decisions, files created/modified, test results, git status, commit hash, and any blockers requiring user input.
