import type {
  ExperienceLevel,
  InterviewMode,
  InterviewSession,
  Prisma,
  PrismaClient,
  QuestionAttemptStatus,
  SessionQuestionAttempt,
  SessionStatus,
  VoiceSessionRecord,
  VoiceSessionStatus,
} from "@prisma/client";
import { mapDatabaseError } from "../errors.js";

export interface CreateSessionWithQuestionsInput {
  candidateId: string;
  targetRole: string;
  experienceLevel: ExperienceLevel;
  mode: InterviewMode;
  moduleIds: string[];
  questionSequence: Array<{
    questionId: string;
    round: number;
    order: number;
  }>;
  maxFollowUpsPerQuestion?: number;
  transcriptConsentGranted?: boolean;
}

export interface UpdateSessionStateInput {
  status?: SessionStatus;
  currentRound?: number;
  currentOrder?: number | null;
  round1CompletedAt?: Date | null;
  startedAt?: Date | null;
  pausedAt?: Date | null;
  endedAt?: Date | null;
  failureReason?: string | null;
}

export interface UpdateAttemptStateInput {
  status?: QuestionAttemptStatus;
  followUpCount?: number;
  askedAt?: Date | null;
  completedAt?: Date | null;
}

export type SessionWithDetails = Prisma.InterviewSessionGetPayload<{
  include: {
    candidate: true;
    modules: { include: { module: true } };
    questionAttempts: {
      include: {
        question: { include: { module: true } };
        evaluation: true;
      };
    };
    reports: true;
  };
}>;

export class InterviewSessionRepository {
  constructor(private readonly db: PrismaClient) {}

  async createWithQuestions(input: CreateSessionWithQuestionsInput): Promise<SessionWithDetails> {
    try {
      return await this.db.$transaction(async (tx) => {
        const session = await tx.interviewSession.create({
          data: {
            candidateId: input.candidateId,
            targetRole: input.targetRole,
            experienceLevel: input.experienceLevel,
            mode: input.mode,
            status: input.questionSequence.length > 0 ? "READY" : "CREATED",
            currentRound: 1,
            currentOrder: input.questionSequence.length > 0 ? 1 : null,
            maxFollowUpsPerQuestion: input.maxFollowUpsPerQuestion ?? 3,
            transcriptConsentGranted: input.transcriptConsentGranted ?? false,
            modules: {
              create: input.moduleIds.map((moduleId) => ({ moduleId })),
            },
            questionAttempts: {
              create: input.questionSequence.map((item) => ({
                questionId: item.questionId,
                round: item.round,
                order: item.order,
                status: "PENDING",
              })),
            },
          },
          include: {
            candidate: true,
            modules: { include: { module: true } },
            questionAttempts: {
              include: {
                question: { include: { module: true } },
                evaluation: true,
              },
              orderBy: { order: "asc" },
            },
            reports: true,
          },
        });
        return session;
      });
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async findAll(candidateId?: string): Promise<InterviewSession[]> {
    try {
      return await this.db.interviewSession.findMany({
        ...(candidateId ? { where: { candidateId } } : {}),
        orderBy: { createdAt: "desc" },
      });
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async findByIdWithDetails(id: string): Promise<SessionWithDetails | null> {
    try {
      return await this.db.interviewSession.findUnique({
        where: { id },
        include: {
          candidate: true,
          modules: { include: { module: true } },
          questionAttempts: {
            include: {
              question: { include: { module: true } },
              evaluation: true,
            },
            orderBy: { order: "asc" },
          },
          reports: { orderBy: { createdAt: "asc" } },
        },
      });
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async updateSessionState(id: string, input: UpdateSessionStateInput): Promise<InterviewSession> {
    try {
      return await this.db.interviewSession.update({
        where: { id },
        data: {
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...(input.currentRound !== undefined ? { currentRound: input.currentRound } : {}),
          ...(input.currentOrder !== undefined ? { currentOrder: input.currentOrder } : {}),
          ...(input.round1CompletedAt !== undefined
            ? { round1CompletedAt: input.round1CompletedAt }
            : {}),
          ...(input.startedAt !== undefined ? { startedAt: input.startedAt } : {}),
          ...(input.pausedAt !== undefined ? { pausedAt: input.pausedAt } : {}),
          ...(input.endedAt !== undefined ? { endedAt: input.endedAt } : {}),
          ...(input.failureReason !== undefined ? { failureReason: input.failureReason } : {}),
        },
      });
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async updateAttemptState(
    attemptId: string,
    input: UpdateAttemptStateInput,
  ): Promise<SessionQuestionAttempt> {
    try {
      return await this.db.sessionQuestionAttempt.update({
        where: { id: attemptId },
        data: {
          ...(input.status !== undefined ? { status: input.status } : {}),
          ...(input.followUpCount !== undefined ? { followUpCount: input.followUpCount } : {}),
          ...(input.askedAt !== undefined ? { askedAt: input.askedAt } : {}),
          ...(input.completedAt !== undefined ? { completedAt: input.completedAt } : {}),
        },
      });
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async applyTransition(params: {
    sessionId: string;
    sessionUpdate: UpdateSessionStateInput;
    attemptUpdates: Array<{ attemptId: string; data: UpdateAttemptStateInput }>;
  }): Promise<void> {
    try {
      await this.db.$transaction(async (tx) => {
        await tx.interviewSession.update({
          where: { id: params.sessionId },
          data: params.sessionUpdate,
        });
        for (const update of params.attemptUpdates) {
          await tx.sessionQuestionAttempt.update({
            where: { id: update.attemptId },
            data: update.data,
          });
        }
      });
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async deleteById(id: string): Promise<void> {
    try {
      await this.db.interviewSession.delete({ where: { id } });
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async createVoiceSession(params: {
    sessionId: string;
    provider: string;
    externalSessionId?: string;
  }): Promise<VoiceSessionRecord> {
    try {
      return await this.db.voiceSessionRecord.create({
        data: {
          sessionId: params.sessionId,
          provider: params.provider,
          status: "ACTIVE",
          externalSessionId: params.externalSessionId ?? null,
        },
      });
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async updateVoiceSessionStatus(
    id: string,
    status: VoiceSessionStatus,
  ): Promise<VoiceSessionRecord> {
    try {
      return await this.db.voiceSessionRecord.update({
        where: { id },
        data: {
          status,
          ...(status !== "ACTIVE" ? { closedAt: new Date() } : {}),
        },
      });
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async findVoiceSessionById(id: string): Promise<VoiceSessionRecord | null> {
    try {
      return await this.db.voiceSessionRecord.findUnique({ where: { id } });
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }
}
