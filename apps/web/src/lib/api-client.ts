import type {
  CandidateSessionSummaryDTO,
  CurrentQuestionResponseDTO,
  ExperienceLevel,
  InterviewMode,
  InterviewReportDTO,
  PublicEvaluationSummary,
  TranscriptEntryDTO,
} from "@ai-interviewer/contracts";
import type { VoiceSessionPayload } from "./voice-client";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000";

export interface PublicModuleItem {
  slug: string;
  title: string;
  description: string;
  questionCount: number;
  round1Count: number;
  round2Count: number;
}

export interface InterviewListItem {
  id: string;
  candidateId: string;
  targetRole: string;
  experienceLevel: ExperienceLevel;
  mode: InterviewMode;
  status: string;
  currentRound: number;
  currentOrder: number | null;
  createdAt: string;
  endedAt: string | null;
}

export interface ReportBundleResponse {
  sessionId: string;
  mode: InterviewMode;
  status: string;
  round1Available: boolean;
  finalAvailable: boolean;
  reports: InterviewReportDTO[];
  questionEvaluations: Array<{
    attemptId: string;
    order: number;
    evaluation: PublicEvaluationSummary;
  }>;
}

async function apiRequest<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
    cache: "no-store",
  });

  const payload = (await response.json().catch(() => null)) as {
    data?: T;
    error?: { message?: string };
  } | null;

  if (!response.ok) {
    throw new Error(payload?.error?.message ?? `Request failed (${response.status})`);
  }
  return payload?.data as T;
}

export const apiClient = {
  listModules: () => apiRequest<PublicModuleItem[]>("/api/v1/modules"),
  listInterviews: () => apiRequest<InterviewListItem[]>("/api/v1/interviews"),
  createCandidate: (body: {
    fullName: string;
    email?: string;
    targetRole: string;
    experienceLevel: ExperienceLevel;
    techStack: string[];
  }) =>
    apiRequest<{ id: string }>("/api/v1/candidates", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  createInterview: (body: {
    candidateId: string;
    targetRole: string;
    experienceLevel: ExperienceLevel;
    mode: InterviewMode;
    moduleSlugs: string[];
    transcriptConsentGranted: boolean;
  }) =>
    apiRequest<CandidateSessionSummaryDTO>("/api/v1/interviews", {
      method: "POST",
      body: JSON.stringify(body),
    }),
  getInterview: (id: string) => apiRequest<CandidateSessionSummaryDTO>(`/api/v1/interviews/${id}`),
  startInterview: (id: string) =>
    apiRequest<CurrentQuestionResponseDTO>(`/api/v1/interviews/${id}/start`, { method: "POST" }),
  pauseInterview: (id: string) =>
    apiRequest<CandidateSessionSummaryDTO>(`/api/v1/interviews/${id}/pause`, { method: "POST" }),
  resumeInterview: (id: string) =>
    apiRequest<CurrentQuestionResponseDTO>(`/api/v1/interviews/${id}/resume`, { method: "POST" }),
  endInterview: (id: string) =>
    apiRequest<CandidateSessionSummaryDTO>(`/api/v1/interviews/${id}/end`, { method: "POST" }),
  getCurrentQuestion: (id: string) =>
    apiRequest<CurrentQuestionResponseDTO>(`/api/v1/interviews/${id}/current-question`),
  submitAnswer: (id: string, body: { content: string; idempotencyKey?: string }) =>
    apiRequest<{
      deduplicated: boolean;
      entry: TranscriptEntryDTO;
      current: CurrentQuestionResponseDTO;
    }>(`/api/v1/interviews/${id}/answers`, { method: "POST", body: JSON.stringify(body) }),
  completeQuestion: (id: string, body: { questionOrder?: number; idempotencyKey?: string }) =>
    apiRequest<{
      idempotent: boolean;
      completedOrder: number;
      round1JustCompleted: boolean;
      interviewCompleted: boolean;
      current: CurrentQuestionResponseDTO;
    }>(`/api/v1/interviews/${id}/complete-question`, {
      method: "POST",
      body: JSON.stringify(body),
    }),
  getTranscript: (id: string) =>
    apiRequest<TranscriptEntryDTO[]>(`/api/v1/interviews/${id}/transcript`),
  getReport: (id: string) => apiRequest<ReportBundleResponse>(`/api/v1/interviews/${id}/report`),
  createVoiceSession: (interviewSessionId: string) =>
    apiRequest<VoiceSessionPayload>("/api/v1/voice/sessions", {
      method: "POST",
      body: JSON.stringify({ interviewSessionId }),
    }),
  closeVoiceSession: (voiceSessionId: string) =>
    apiRequest<unknown>(`/api/v1/voice/sessions/${voiceSessionId}`, { method: "DELETE" }),
  getAgentPrompt: (id: string) =>
    apiRequest<{ systemInstruction: string }>(`/api/v1/interviews/${id}/agent-prompt`),
};
