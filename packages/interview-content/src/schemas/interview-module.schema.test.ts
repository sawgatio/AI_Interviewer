import { describe, expect, it } from "vitest";
import {
  toCandidateQuestionDTO,
  type InterviewQuestionContent,
} from "./interview-module.schema.js";

describe("toCandidateQuestionDTO", () => {
  it("omits interviewer-only and evaluator-only fields", () => {
    const syntheticFixture: InterviewQuestionContent = {
      id: "fixture-1",
      moduleSlug: "fixture-module",
      round: 1,
      order: 1,
      topic: "Synthetic Test Topic",
      difficulty: "MEDIUM",
      candidatePrompt: "Candidate-visible prompt.",
      context: "Short context.",
      followUpQuestions: ["PRIVATE_FOLLOW_UP"],
      evaluationCriteria: {
        conceptualUnderstanding: ["PRIVATE_CRITERION"],
        technicalDepth: ["PRIVATE_CRITERION"],
        practicalApplication: ["PRIVATE_CRITERION"],
        problemSolving: ["PRIVATE_CRITERION"],
        communication: ["PRIVATE_CRITERION"],
      },
      expectedSignals: ["PRIVATE_SIGNAL"],
      commonMisconceptions: ["PRIVATE_MISCONCEPTION"],
      tags: ["fixture"],
    };

    const dto = toCandidateQuestionDTO(syntheticFixture);
    expect(dto.candidatePrompt).toBe("Candidate-visible prompt.");
    expect("followUpQuestions" in dto).toBe(false);
    expect("evaluationCriteria" in dto).toBe(false);
    expect("expectedSignals" in dto).toBe(false);
    expect("commonMisconceptions" in dto).toBe(false);
  });
});
