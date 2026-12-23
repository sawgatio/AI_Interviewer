import { describe, expect, it } from "vitest";
import { MockEvaluationProvider } from "./evaluation.provider.js";
import { QuestionEvaluationOutputSchema } from "./evaluation.schema.js";

const baseQuestion = {
  topic: "PostgreSQL MVCC & Isolation",
  difficulty: "MEDIUM",
  candidatePrompt: "Prevent double-spend under READ COMMITTED.",
  evaluationCriteria: { conceptual: ["Explains MVCC race"] },
  expectedSignals: [
    "Both transactions read balance 100 before either commits",
    "Atomic UPDATE or SELECT FOR UPDATE prevents double-spend",
    "SERIALIZABLE requires retry handling for serialization errors",
  ],
  commonMisconceptions: ["Assuming BEGIN/COMMIT alone prevents race conditions"],
};

describe("technical evaluation engine", () => {
  const provider = new MockEvaluationProvider();

  it("scores strong, incomplete, and empty answers differently", async () => {
    const strong = await provider.evaluate({
      candidateProfile: { targetRole: "Backend Engineer", experienceLevel: "MID" },
      question: baseQuestion,
      transcriptLines: [
        {
          speaker: "CANDIDATE",
          kind: "ANSWER",
          content:
            "Under READ COMMITTED both transactions read balance 100 before either commits in Postgres. I prevent double-spend using an atomic conditional UPDATE or SELECT FOR UPDATE inside a transaction, or SERIALIZABLE isolation with retry handling for serialization errors because trade-offs exist in production throughput.",
        },
      ],
    });

    const incomplete = await provider.evaluate({
      candidateProfile: { targetRole: "Backend Engineer", experienceLevel: "MID" },
      question: baseQuestion,
      transcriptLines: [
        {
          speaker: "CANDIDATE",
          kind: "ANSWER",
          content: "You should use a transaction and locking in the database.",
        },
      ],
    });

    const empty = await provider.evaluate({
      candidateProfile: { targetRole: "Backend Engineer", experienceLevel: "MID" },
      question: baseQuestion,
      transcriptLines: [],
    });

    expect(strong.output.score).toBeGreaterThan(incomplete.output.score);
    expect(incomplete.output.score).toBeGreaterThan(empty.output.score);
    expect(empty.output.score).toBe(0);
  });

  it("rejects mismatched total vs dimension sum in schema validation", () => {
    const bad = QuestionEvaluationOutputSchema.safeParse({
      score: 10,
      dimensions: {
        conceptual: 1,
        technicalDepth: 1,
        practicalApplication: 1,
        problemSolving: 1,
        communication: 1,
      },
      correctPoints: [],
      incorrectPoints: [],
      missingConcepts: [],
      evidence: [],
      misconceptions: [],
      hiringExpectation: "Mismatch",
      confidence: 0.8,
    });
    expect(bad.success).toBe(false);
  });
});
