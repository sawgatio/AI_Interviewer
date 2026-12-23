import { z } from "zod";
import {
  CandidateQuestionSchema,
  ExperienceLevelSchema,
  HiringRecommendationSchema,
  InterviewModeSchema,
  QuestionAttemptStatusSchema,
  QuestionDimensionScoresSchema,
  RoundNumberSchema,
  SessionStatusSchema,
  TranscriptSpeakerSchema,
} from "./common.js";

export const UuidParamSchema = z.object({
  id: z.string().uuid(),
});

export const CreateCandidateRequestSchema = z.object({
  fullName: z.string().trim().min(1).max(120),
  email: z.string().trim().email().optional(),
  currentRole: z.string().trim().min(1).max(120).optional(),
  yearsOfExperience: z.number().min(0).max(60).optional(),
  targetRole: z.string().trim().min(1).max(120),
  experienceLevel: ExperienceLevelSchema,
  techStack: z.array(z.string().trim().min(1).max(60)).max(30).optional(),
  notes: z.string().max(2000).optional(),
});
export type CreateCandidateRequest = z.infer<typeof CreateCandidateRequestSchema>;

export const UpdateCandidateRequestSchema = CreateCandidateRequestSchema.partial().extend({
  email: z.string().trim().email().nullable().optional(),
  currentRole: z.string().trim().min(1).max(120).nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
});
export type UpdateCandidateRequest = z.infer<typeof UpdateCandidateRequestSchema>;

export const CreateInterviewRequestSchema = z.object({
  candidateId: z.string().uuid(),
  targetRole: z.string().trim().min(1).max(120).optional(),
  experienceLevel: ExperienceLevelSchema.optional(),
  mode: InterviewModeSchema,
  moduleSlugs: z.array(z.string().trim().min(1)).min(1),
  maxFollowUpsPerQuestion: z.number().int().min(0).max(10).optional(),
  transcriptConsentGranted: z.boolean().default(false),
});
export type CreateInterviewRequest = z.infer<typeof CreateInterviewRequestSchema>;

export const SubmitAnswerRequestSchema = z.object({
  content: z.string().trim().min(1).max(15000),
  questionOrder: z.number().int().min(1).max(20).optional(),
  idempotencyKey: z.string().trim().min(1).max(128).optional(),
});
export type SubmitAnswerRequest = z.infer<typeof SubmitAnswerRequestSchema>;

export const RequestFollowUpRequestSchema = z.object({
  prompt: z.string().trim().min(1).max(2000),
  questionOrder: z.number().int().min(1).max(20).optional(),
  idempotencyKey: z.string().trim().min(1).max(128).optional(),
});
export type RequestFollowUpRequest = z.infer<typeof RequestFollowUpRequestSchema>;

export const CompleteQuestionRequestSchema = z.object({
  questionOrder: z.number().int().min(1).max(20).optional(),
  idempotencyKey: z.string().trim().min(1).max(128).optional(),
});
export type CompleteQuestionRequest = z.infer<typeof CompleteQuestionRequestSchema>;

export const CreateVoiceSessionRequestSchema = z.object({
  interviewSessionId: z.string().uuid(),
});
export type CreateVoiceSessionRequest = z.infer<typeof CreateVoiceSessionRequestSchema>;

export const TranscriptEntryDTOSchema = z.object({
  id: z.string(),
  attemptId: z.string().nullable(),
  speaker: TranscriptSpeakerSchema,
  kind: z.enum(["MAIN_QUESTION", "ANSWER", "FOLLOW_UP", "FOLLOW_UP_ANSWER", "SYSTEM_NOTE"]),
  content: z.string(),
  sequenceNumber: z.number().int().positive(),
  createdAt: z.string(),
});
export type TranscriptEntryDTO = z.infer<typeof TranscriptEntryDTOSchema>;

export const PublicEvaluationSummarySchema = z.object({
  score: z.number().min(0).max(10),
  dimensions: QuestionDimensionScoresSchema,
  correctPoints: z.array(z.string()),
  incorrectPoints: z.array(z.string()),
  missingConcepts: z.array(z.string()),
  evidence: z.array(z.string()),
  misconceptions: z.array(z.string()),
  hiringExpectation: z.string(),
  confidence: z.number().min(0).max(1),
});
export type PublicEvaluationSummary = z.infer<typeof PublicEvaluationSummarySchema>;

export const CandidateSessionSummarySchema = z.object({
  id: z.string(),
  candidateId: z.string(),
  targetRole: z.string(),
  experienceLevel: ExperienceLevelSchema,
  mode: InterviewModeSchema,
  status: SessionStatusSchema,
  currentRound: RoundNumberSchema,
  currentOrder: z.number().int().min(1).max(20).nullable(),
  totalQuestions: z.number().int().min(0),
  completedQuestions: z.number().int().min(0),
  selectedModules: z.array(z.object({ slug: z.string(), title: z.string() })),
  maxFollowUpsPerQuestion: z.number().int().min(0),
  transcriptConsentGranted: z.boolean(),
  round1CompletedAt: z.string().nullable(),
  startedAt: z.string().nullable(),
  pausedAt: z.string().nullable(),
  endedAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});
export type CandidateSessionSummaryDTO = z.infer<typeof CandidateSessionSummarySchema>;

export const CurrentQuestionResponseSchema = z.object({
  sessionId: z.string(),
  status: SessionStatusSchema,
  currentRound: RoundNumberSchema,
  attemptId: z.string().nullable(),
  attemptStatus: QuestionAttemptStatusSchema.nullable(),
  followUpCount: z.number().int().min(0),
  maxFollowUpsPerQuestion: z.number().int().min(0),
  question: CandidateQuestionSchema.nullable(),
});
export type CurrentQuestionResponseDTO = z.infer<typeof CurrentQuestionResponseSchema>;

export const InterviewReportDTOSchema = z.object({
  id: z.string(),
  sessionId: z.string(),
  type: z.enum(["ROUND_1", "FINAL"]),
  totalScore: z.number(),
  maxScore: z.number(),
  recommendation: HiringRecommendationSchema.nullable(),
  summary: z.unknown(),
  createdAt: z.string(),
});
export type InterviewReportDTO = z.infer<typeof InterviewReportDTOSchema>;
