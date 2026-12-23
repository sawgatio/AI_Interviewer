import { z } from "zod";
import {
  DifficultySchema,
  RoundNumberSchema,
  type CandidateQuestionDTO,
} from "@ai-interviewer/contracts";

export const EvaluationCriteriaSchema = z.object({
  conceptualUnderstanding: z.array(z.string().min(1)).min(1),
  technicalDepth: z.array(z.string().min(1)).min(1),
  practicalApplication: z.array(z.string().min(1)).min(1),
  problemSolving: z.array(z.string().min(1)).min(1),
  communication: z.array(z.string().min(1)).min(1),
});

export const InterviewQuestionContentSchema = z.object({
  id: z.string().min(1),
  moduleSlug: z.string().min(1),
  round: RoundNumberSchema,
  order: z.number().int().min(1).max(20),
  topic: z.string().min(1),
  difficulty: DifficultySchema,
  candidatePrompt: z.string().min(1),
  context: z.string().optional(),
  codeSnippet: z.string().optional(),
  followUpQuestions: z.array(z.string().min(1)),
  evaluationCriteria: EvaluationCriteriaSchema,
  expectedSignals: z.array(z.string().min(1)).min(1),
  commonMisconceptions: z.array(z.string().min(1)),
  tags: z.array(z.string().min(1)),
});

export type InterviewQuestionContent = z.infer<typeof InterviewQuestionContentSchema>;

export const InterviewModuleContentSchema = z.object({
  slug: z.string().min(1),
  title: z.string().min(1),
  description: z.string().min(1),
  sourceFile: z.string().optional(),
  questions: z.array(InterviewQuestionContentSchema),
});

export type InterviewModuleContent = z.infer<typeof InterviewModuleContentSchema>;

/**
 * Strips all interviewer-only and evaluator-only fields before exposing a question to candidates.
 */
export function toCandidateQuestionDTO(question: InterviewQuestionContent): CandidateQuestionDTO {
  return {
    id: question.id,
    moduleSlug: question.moduleSlug,
    round: question.round,
    order: question.order,
    topic: question.topic,
    difficulty: question.difficulty,
    candidatePrompt: question.candidatePrompt,
    ...(question.context !== undefined ? { context: question.context } : {}),
    ...(question.codeSnippet !== undefined ? { codeSnippet: question.codeSnippet } : {}),
    tags: [...question.tags],
  };
}
