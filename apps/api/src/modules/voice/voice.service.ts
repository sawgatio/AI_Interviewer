import type { InterviewSessionRepository } from "../../database/repositories/index.js";
import { assertCandidateOwnership } from "../../shared/engine-errors.js";
import { conflictError, notFoundError } from "../../shared/errors.js";
import type { VoiceProvider } from "./voice.provider.js";

export interface VoiceSessionResponse {
  id: string;
  interviewSessionId: string;
  provider: "mock" | "gemini";
  transport: "mock" | "websocket";
  status: "ACTIVE" | "CLOSED" | "FAILED";
  mockMode: boolean;
  externalSessionId: string | null;
  ephemeralToken?: string;
  wsEndpoint?: string;
  model?: string;
  voiceName?: string;
  expiresAt?: string;
  createdAt: string;
  closedAt: string | null;
}

export class VoiceSessionService {
  constructor(
    private readonly voiceProvider: VoiceProvider,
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

    const provisioned = await this.voiceProvider.provisionSession({
      interviewSessionId: interview.id,
    });

    const record = await this.sessionRepo.createVoiceSession({
      sessionId: interview.id,
      provider: provisioned.provider,
      externalSessionId: provisioned.externalSessionId,
    });

    return {
      id: record.id,
      interviewSessionId: record.sessionId,
      provider: provisioned.provider,
      transport: provisioned.transport,
      status: record.status,
      mockMode: provisioned.provider === "mock",
      externalSessionId: record.externalSessionId,
      ...(provisioned.ephemeralToken ? { ephemeralToken: provisioned.ephemeralToken } : {}),
      ...(provisioned.wsEndpoint ? { wsEndpoint: provisioned.wsEndpoint } : {}),
      ...(provisioned.model ? { model: provisioned.model } : {}),
      ...(provisioned.voiceName ? { voiceName: provisioned.voiceName } : {}),
      ...(provisioned.expiresAt ? { expiresAt: provisioned.expiresAt } : {}),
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

    const provider = closed.provider === "gemini" ? "gemini" : "mock";
    return {
      id: closed.id,
      interviewSessionId: closed.sessionId,
      provider,
      transport: provider === "gemini" ? "websocket" : "mock",
      status: closed.status,
      mockMode: provider === "mock",
      externalSessionId: closed.externalSessionId,
      createdAt: closed.createdAt.toISOString(),
      closedAt: closed.closedAt ? closed.closedAt.toISOString() : null,
    };
  }
}
