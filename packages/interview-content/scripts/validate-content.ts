import { INTERVIEW_MODULES, validateInterviewModules } from "../src/index.js";

const result = validateInterviewModules([...INTERVIEW_MODULES]);

console.log(
  JSON.stringify(
    {
      valid: result.valid,
      moduleCount: result.moduleCount,
      questionCount: result.questionCount,
      round1Count: result.round1Count,
      round2Count: result.round2Count,
      issues: result.issues,
    },
    null,
    2,
  ),
);

if (!result.valid) {
  process.exit(1);
}
