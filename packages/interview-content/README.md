# `@ai-interviewer/interview-content`

Structured, schema-validated interview curriculum modules separating candidate-visible fields (`candidatePrompt`, `context`, `codeSnippet`, `tags`) from interviewer-only and evaluator-only fields (`followUpQuestions`, `evaluationCriteria`, `expectedSignals`, `commonMisconceptions`).

## Content Provenance Note

As recorded in [`docs/audit/CONTENT_GAP_ANALYSIS.md`](../../docs/audit/CONTENT_GAP_ANALYSIS.md), **0 source HTML interview modules** were present in the repository during Phase 00. To unblock full end-to-end interview execution, evaluation, and testing, the 8 modules in `src/modules/` (20 questions: Round 1 Q1–Q10, Round 2 Q11–Q20) were **freshly authored** as the default backend engineering curriculum (not migrated from HTML).

When legacy HTML modules are supplied later:
1. Place them unchanged inside a dedicated folder (e.g., `legacy-html/`).
2. Run `scripts/import-html.ts <folder>` to inspect and map them into JSON modules.
3. Validate with `scripts/validate-content.ts`.
