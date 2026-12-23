import { describe, expect, it } from "vitest";
import { INTERVIEW_ENGINE_CONSTANTS } from "./index.js";

describe("interview engine constants", () => {
  it("defines 20 total questions split evenly across 2 rounds", () => {
    expect(
      INTERVIEW_ENGINE_CONSTANTS.ROUND_1_QUESTION_COUNT +
        INTERVIEW_ENGINE_CONSTANTS.ROUND_2_QUESTION_COUNT,
    ).toBe(INTERVIEW_ENGINE_CONSTANTS.TOTAL_QUESTIONS);
    expect(INTERVIEW_ENGINE_CONSTANTS.TOTAL_QUESTIONS).toBe(20);
  });
});
