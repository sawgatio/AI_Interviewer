# Security Model

- **Permanent API key isolation:** `GEMINI_API_KEY` and `OPENAI_API_KEY` stay strictly on `apps/api`. ESLint enforces that `apps/web` never reads private server env vars.
- **Ephemeral voice tokens:** Live Gemini voice sessions use single-use, short-lived ephemeral tokens minted server-side via `@google/genai` `authTokens.create`.
- **Rubric & answer confidentiality:** Candidate-facing DTOs allow-list public fields only; `evaluationCriteria`, `expectedSignals`, `commonMisconceptions`, and `followUpQuestions` never leak to `apps/web` or the live voice agent prompt.
- **Prompt-injection defense:** Candidate speech/transcript is delimited as untrusted data; state progression is enforced strictly by the backend `interview-engine` and Zod-validated agent tool gate (no raw SQL or DB access for LLMs).
- **HTTP hardening:** Helmet security headers, `x-powered-by` disabled, `256kb` JSON limit (`413`), malformed JSON handling (`400`), CORS origin allow-list, and `/api/v1` rate limiting (`429` + `Retry-After`).
- **Log redaction:** Pino redacts `authorization`, `cookie`, `set-cookie`, `apiKey`, `ephemeralToken`, `wsEndpoint`, `GEMINI_API_KEY`, `OPENAI_API_KEY`, and `DATABASE_URL`.
