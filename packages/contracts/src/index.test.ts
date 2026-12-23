import { describe, expect, it } from "vitest";
import { CandidateQuestionSchema, QuestionDimensionScoresSchema } from "./index.js";

describe("contracts schemas", () => {
  it("accepts valid 5x2 dimension scores", () => {
    const parsed = QuestionDimensionScoresSchema.parse({
      conceptual: 2,
      technicalDepth: 1.5,
      practicalApplication: 2,
      problemSolving: 1,
      communication: 2,
    });
    expect(parsed.conceptual).toBe(2);
  });

  it("strips unknown fields from candidate question schema", () => {
    const parsed = CandidateQuestionSchema.parse({
      id: "q-1",
      moduleSlug: "node-runtime",
      round: 1,
      order: 1,
      topic: "Event Loop",
      difficulty: "MEDIUM",
      candidatePrompt: "Explain the Node.js event loop.",
      tags: ["event-loop"],
      expectedSignals: ["SHOULD_NOT_APPEAR"],
    });
    expect("expectedSignals" in parsed).toBe(false);
  });
});
