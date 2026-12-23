import { randomUUID } from "node:crypto";
import type { AppEnv } from "../../config/env.js";
import type { InterviewSessionRepository } from "../../database/repositories/index.js";
import { assertCandidateOwnership } from "../../shared/engine-errors.js";
import { conflictError, notFoundError } from "../../shared/errors.js";

export interface VoiceSessionResponse {
  id: string;
  interviewSessionId: string;
  provider: "mock" | "gemini" | "openai";
  status: "ACTIVE" | "CLOSED" | "FAILED";
  mockMode: boolean;
  externalSessionId: string | null;
  createdAt: string;
  closedAt: string | null;
}

export class VoiceSessionService {
  constructor(
    private readonly env: Pick<AppEnv, "MOCK_MODE" | "VOICE_PROVIDER">,
    private readonly sessionRepo: InterviewSessionRepository,
  ) {}

  async createSession(
    interviewSessionId: string,
    requesterCandidateId?: string,
  ): Promise<VoiceSessionResponse> {
    const interview = await this.sessionRepo.findByIdWithDetails(interviewSessionId);
    if (!interview) {
      throw notFoundError(`Interview session ${interviewSessionId} not found`);
    }
    assertCandidateOwnership(interview.candidateId, requesterCandidateId);

    if (interview.status === "COMPLETED" || interview.status === "ABANDONED") {
      throw conflictError(`Cannot start voice session for ${interview.status} interview`);
    }

    const provider = this.env.MOCK_MODE ? "mock" : this.env.VOICE_PROVIDER;
    const record = await this.sessionRepo.createVoiceSession({
      sessionId: interview.id,
      provider,
      externalSessionId: provider === "mock" ? `mock-voice-${randomUUID()}` : undefined,
    });

    return {
      id: record.id,
      interviewSessionId: record.sessionId,
      provider: provider,
      status: record.status,
      mockMode: provider === "mock",
      externalSessionId: record.externalSessionId,
      createdAt: record.createdAt.toISOString(),
      closedAt: record.closedAt ? record.closedAt.toISOString() : null,
    };
  }

  async closeSession(
    voiceSessionId: string,
    requesterCandidateId?: string,
  ): Promise<VoiceSessionResponse> {
    const existing = await this.sessionRepo.findVoiceSessionById(voiceSessionId);
    if (!existing) {
      throw notFoundError(`Voice session ${voiceSessionId} not found`);
    }
    const interview = await this.sessionRepo.findByIdWithDetails(existing.sessionId);
    if (interview) {
      assertCandidateOwnership(interview.candidateId, requesterCandidateId);
    }

    const closed =
      existing.status === "CLOSED"
        ? existing
        : await this.sessionRepo.updateVoiceSessionStatus(voiceSessionId, "CLOSED");

    return {
      id: closed.id,
      interviewSessionId: closed.sessionId,
      provider:
        closed.provider === "gemini" || closed.provider === "openai" ? closed.provider : "mock",
      status: closed.status,
      mockMode: closed.provider === "mock",
      externalSessionId: closed.externalSessionId,
      createdAt: closed.createdAt.toISOString(),
      closedAt: closed.closedAt ? closed.closedAt.toISOString() : null,
    };
  }
}
