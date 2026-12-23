import { z } from "zod";

export const InterviewModeSchema = z.enum(["REALISTIC", "PRACTICE"]);
export type InterviewMode = z.infer<typeof InterviewModeSchema>;

export const ExperienceLevelSchema = z.enum(["JUNIOR", "MID", "SENIOR", "STAFF"]);
export type ExperienceLevel = z.infer<typeof ExperienceLevelSchema>;

export const DifficultySchema = z.enum(["EASY", "MEDIUM", "HARD"]);
export type Difficulty = z.infer<typeof DifficultySchema>;

export const RoundNumberSchema = z.union([z.literal(1), z.literal(2)]);
export type RoundNumber = z.infer<typeof RoundNumberSchema>;

export const SessionStatusSchema = z.enum([
  "CREATED",
  "READY",
  "IN_PROGRESS",
  "PAUSED",
  "COMPLETED",
  "ABANDONED",
  "FAILED",
]);
export type SessionStatus = z.infer<typeof SessionStatusSchema>;

export const QuestionAttemptStatusSchema = z.enum([
  "PENDING",
  "ASKED",
  "ANSWERING",
  "FOLLOW_UP",
  "EVALUATED",
  "COMPLETED",
]);
export type QuestionAttemptStatus = z.infer<typeof QuestionAttemptStatusSchema>;

export const TranscriptSpeakerSchema = z.enum(["INTERVIEWER", "CANDIDATE", "SYSTEM"]);
export type TranscriptSpeaker = z.infer<typeof TranscriptSpeakerSchema>;

export const ApiErrorSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
    details: z.unknown().optional(),
    requestId: z.string().optional(),
  }),
});
export type ApiErrorResponse = z.infer<typeof ApiErrorSchema>;

export const HealthResponseSchema = z.object({
  status: z.enum(["ok", "degraded"]),
  service: z.string(),
  mockMode: z.boolean(),
  database: z.enum(["connected", "disconnected", "skipped"]).optional(),
  timestamp: z.string(),
});
export type HealthResponse = z.infer<typeof HealthResponseSchema>;

/**
 * Candidate-safe question DTO.
 * Never includes private rubrics, expected signals, misconceptions, or ideal answers.
 */
export const CandidateQuestionSchema = z.object({
  id: z.string(),
  moduleSlug: z.string(),
  round: RoundNumberSchema,
  order: z.number().int().min(1).max(20),
  topic: z.string(),
  difficulty: DifficultySchema,
  candidatePrompt: z.string(),
  context: z.string().optional(),
  codeSnippet: z.string().optional(),
  tags: z.array(z.string()),
});
export type CandidateQuestionDTO = z.infer<typeof CandidateQuestionSchema>;

export const QuestionDimensionScoresSchema = z.object({
  conceptual: z.number().min(0).max(2),
  technicalDepth: z.number().min(0).max(2),
  practicalApplication: z.number().min(0).max(2),
  problemSolving: z.number().min(0).max(2),
  communication: z.number().min(0).max(2),
});
export type QuestionDimensionScores = z.infer<typeof QuestionDimensionScoresSchema>;

export const HiringRecommendationSchema = z.enum([
  "STRONG_HIRE",
  "HIRE",
  "BORDERLINE",
  "NOT_YET_READY",
]);
export type HiringRecommendation = z.infer<typeof HiringRecommendationSchema>;
