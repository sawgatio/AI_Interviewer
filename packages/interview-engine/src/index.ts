/**
 * Core interview orchestration constants.
 * Full state machine is implemented in Phase 05.
 */
export const INTERVIEW_ENGINE_CONSTANTS = {
  ROUND_1_QUESTION_COUNT: 10,
  ROUND_2_QUESTION_COUNT: 10,
  TOTAL_QUESTIONS: 20,
  DEFAULT_MAX_FOLLOW_UPS_PER_QUESTION: 3,
} as const;
