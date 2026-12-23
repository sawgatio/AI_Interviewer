import { describe, expect, it } from "vitest";
import { getAllQuestionsOrdered, INTERVIEW_MODULES, validateInterviewModules } from "./index.js";

describe("structured interview content bank", () => {
  it("validates all 8 modules and 20 ordered questions across Round 1 and Round 2", () => {
    const result = validateInterviewModules([...INTERVIEW_MODULES]);
    expect(result.valid).toBe(true);
    expect(result.moduleCount).toBe(8);
    expect(result.questionCount).toBe(20);
    expect(result.round1Count).toBe(10);
    expect(result.round2Count).toBe(10);
    expect(result.issues.filter((i) => i.level === "error")).toHaveLength(0);

    const ordered = getAllQuestionsOrdered();
    expect(ordered.map((q) => q.order)).toEqual(
      Array.from({ length: 20 }, (_, index) => index + 1),
    );
  });

  it("detects duplicate IDs, duplicate orders, and invalid round assignments", () => {
    const invalid = [
      {
        slug: "dup-mod",
        title: "Dup",
        description: "Test",
        questions: [
          {
            id: "dup-1",
            moduleSlug: "dup-mod",
            round: 2,
            order: 1,
            topic: "Wrong round",
            difficulty: "EASY",
            candidatePrompt: "Prompt?",
            followUpQuestions: [],
            evaluationCriteria: {
              conceptualUnderstanding: ["a"],
              technicalDepth: ["a"],
              practicalApplication: ["a"],
              problemSolving: ["a"],
              communication: ["a"],
            },
            expectedSignals: ["s"],
            commonMisconceptions: [],
            tags: ["t"],
          },
          {
            id: "dup-1",
            moduleSlug: "dup-mod",
            round: 1,
            order: 1,
            topic: "Dup",
            difficulty: "EASY",
            candidatePrompt: "Prompt?",
            followUpQuestions: [],
            evaluationCriteria: {
              conceptualUnderstanding: ["a"],
              technicalDepth: ["a"],
              practicalApplication: ["a"],
              problemSolving: ["a"],
              communication: ["a"],
            },
            expectedSignals: ["s"],
            commonMisconceptions: [],
            tags: ["t"],
          },
        ],
      },
    ];
    const result = validateInterviewModules(invalid);
    expect(result.valid).toBe(false);
    const codes = result.issues.map((i) => i.code);
    expect(codes).toContain("INVALID_ROUND_ASSIGNMENT");
    expect(codes).toContain("DUPLICATE_QUESTION_ID");
    expect(codes).toContain("DUPLICATE_QUESTION_ORDER");
  });
});
