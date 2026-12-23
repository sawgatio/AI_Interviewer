import type {
  PrismaClient,
  TranscriptEntry,
  TranscriptKind,
  TranscriptSpeaker,
} from "@prisma/client";
import { isUniqueConstraintError, mapDatabaseError } from "../errors.js";

export interface AppendTranscriptInput {
  sessionId: string;
  attemptId?: string;
  speaker: TranscriptSpeaker;
  kind: TranscriptKind;
  content: string;
  idempotencyKey?: string;
}

export class TranscriptRepository {
  constructor(private readonly db: PrismaClient) {}

  async append(
    input: AppendTranscriptInput,
  ): Promise<{ entry: TranscriptEntry; deduplicated: boolean }> {
    try {
      return await this.db.$transaction(async (tx) => {
        if (input.idempotencyKey) {
          const existing = await tx.transcriptEntry.findUnique({
            where: {
              sessionId_idempotencyKey: {
                sessionId: input.sessionId,
                idempotencyKey: input.idempotencyKey,
              },
            },
          });
          if (existing) {
            return { entry: existing, deduplicated: true };
          }
        }

        const last = await tx.transcriptEntry.findFirst({
          where: { sessionId: input.sessionId },
          orderBy: { sequenceNumber: "desc" },
          select: { sequenceNumber: true },
        });
        const nextSequence = (last?.sequenceNumber ?? 0) + 1;

        const entry = await tx.transcriptEntry.create({
          data: {
            sessionId: input.sessionId,
            attemptId: input.attemptId ?? null,
            speaker: input.speaker,
            kind: input.kind,
            content: input.content,
            sequenceNumber: nextSequence,
            idempotencyKey: input.idempotencyKey ?? null,
          },
        });
        return { entry, deduplicated: false };
      });
    } catch (err) {
      // Handle race where a concurrent insert won the idempotency unique key.
      if (input.idempotencyKey && isUniqueConstraintError(err)) {
        const existing = await this.db.transcriptEntry.findUnique({
          where: {
            sessionId_idempotencyKey: {
              sessionId: input.sessionId,
              idempotencyKey: input.idempotencyKey,
            },
          },
        });
        if (existing) {
          return { entry: existing, deduplicated: true };
        }
      }
      throw mapDatabaseError(err);
    }
  }

  async listBySession(sessionId: string): Promise<TranscriptEntry[]> {
    try {
      return await this.db.transcriptEntry.findMany({
        where: { sessionId },
        orderBy: { sequenceNumber: "asc" },
      });
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }
}
