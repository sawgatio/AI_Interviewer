import { z } from "zod";
import { QuestionDimensionScoresSchema } from "@ai-interviewer/contracts";

export const EVALUATION_PROMPT_VERSION = "eval-v1.0";

export const QuestionEvaluationOutputSchema = z
  .object({
    score: z.number().min(0).max(10),
    dimensions: QuestionDimensionScoresSchema,
    correctPoints: z.array(z.string()),
    incorrectPoints: z.array(z.string()),
    missingConcepts: z.array(z.string()),
    evidence: z.array(z.string()),
    misconceptions: z.array(z.string()),
    hiringExpectation: z.string().min(1),
    confidence: z.number().min(0).max(1),
  })
  .superRefine((val, ctx) => {
    const sum =
      val.dimensions.conceptual +
      val.dimensions.technicalDepth +
      val.dimensions.practicalApplication +
      val.dimensions.problemSolving +
      val.dimensions.communication;
    if (Math.abs(sum - val.score) > 0.25) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: `Total score (${val.score}) does not match sum of dimensions (${sum})`,
        path: ["score"],
      });
    }
  });

export type QuestionEvaluationOutput = z.infer<typeof QuestionEvaluationOutputSchema>;

export interface EvaluationInput {
  candidateProfile: {
    targetRole: string;
    experienceLevel: string;
  };
  question: {
    topic: string;
    difficulty: string;
    candidatePrompt: string;
    context?: string;
    codeSnippet?: string;
    evaluationCriteria: unknown;
    expectedSignals: string[];
    commonMisconceptions: string[];
  };
  transcriptLines: Array<{ speaker: string; kind: string; content: string }>;
}
