# Content Gap Analysis — Phase 00

- **Audit Date:** 2026-12-23
- **Reference Source:** Existing workspace HTML modules (`0` files found — see [`HTML_MODULE_INVENTORY.md`](./HTML_MODULE_INVENTORY.md))

---

## 1. Summary

| Metric | Target | Available in Workspace | Gap |
|---|---:|---:|---:|
| Total main interview questions | 20 | 0 | **20 missing** |
| Round 1 questions (Q1–Q10) | 10 | 0 | **10 missing** |
| Round 2 questions (Q11–Q20) | 10 | 0 | **10 missing** |
| Follow-up question sets | 20 | 0 | **20 missing** |
| Evaluation rubrics (5 dimensions × 2 marks = 10 marks/question) | 20 | 0 | **20 missing** |
| Expected technical signals | 20 | 0 | **20 missing** |
| Common misconceptions | 20 | 0 | **20 missing** |
| Candidate-facing instructions | Required | 0 | **Missing** |
| Code snippets / technical scenarios (where applicable) | Required per module | 0 | **Missing** |
| Difficulty classifications (`EASY` / `MEDIUM` / `HARD`) | 20 | 0 | **20 missing** |

Per Phase 00 rules, **no missing questions have been invented**.

---

## 2. Comparison Against Target Interview Structure

The playbook specifies a 20-question, two-round backend engineering interview, and lists the following example backend module domains in Phase 03:

| Module Domain (Playbook Example) | Source File Present | Questions Extracted | Status |
|---|---|---:|---|
| Node.js Runtime (`node-runtime`) | No | 0 | Missing — awaiting source HTML |
| JavaScript / TypeScript (`javascript-typescript`) | No | 0 | Missing — awaiting source HTML |
| Express & API Design (`express-api-design`) | No | 0 | Missing — awaiting source HTML |
| PostgreSQL (`postgresql`) | No | 0 | Missing — awaiting source HTML |
| Redis (`redis`) | No | 0 | Missing — awaiting source HTML |
| Concurrency (`concurrency`) | No | 0 | Missing — awaiting source HTML |
| Security (`security`) | No | 0 | Missing — awaiting source HTML |
| System Design (`system-design`) | No | 0 | Missing — awaiting source HTML |

*Note: Exact module names and round assignments must be mapped from the actual HTML modules once they are provided.*

---

## 3. Comparison Against Required Rubric & Content Fields

Each migrated question in Phase 03 needs to cleanly separate candidate-visible fields from evaluator-only fields:

| Content Requirement | Visibility | Current Coverage | Gap |
|---|---|---|---|
| `id`, `round` (1 or 2), `order` | Shared | 0% | Missing |
| `topic`, `difficulty`, `tags` | Shared | 0% | Missing |
| `candidatePrompt`, `context`, `codeSnippet` | Candidate-facing | 0% | Missing |
| `followUpQuestions` | Interviewer-only | 0% | Missing |
| `evaluationCriteria` (conceptual, technical depth, practical application, problem solving, communication) | Evaluator-only | 0% | Missing |
| `expectedSignals` | Evaluator-only | 0% | Missing |
| `commonMisconceptions` | Evaluator-only | 0% | Missing |

---

## 4. Duplicate & Coverage Risks

Because no HTML source files exist in the workspace:
- Coverage across Round 1 (questions 1–10) and Round 2 (questions 11–20) is currently **0/20 (0%)**.
- Duplicate detection and conflict resolution cannot be performed until the actual source files are placed in the repository.
- **Note for Phase 10 alignment:** The playbook references "Junior backend readiness" in Round 1 report requirements and multiple experience levels in product requirements; once source HTML files are added, verify whether rubrics/questions target a single level (e.g., junior) or span multiple experience levels.

---

## 5. Required Input to Close This Gap

1. Provide or place the existing HTML interview module files (plus any referenced CSS/JS/JSON/Markdown assets) into the workspace.
2. Re-run `HTML_MODULE_INVENTORY.md` and `CONTENT_GAP_ANALYSIS.md` against the real source files before beginning **Phase 03**.
3. Note that **Phase 01 (Architecture)** and **Phase 02 (Scaffolding)** are **not** strictly blocked on the HTML files, though confirming their location early is recommended.
