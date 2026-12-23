import type {
  HiringRecommendation,
  InterviewReport,
  Prisma,
  PrismaClient,
  QuestionEvaluation,
  ReportType,
} from "@prisma/client";
import { mapDatabaseError } from "../errors.js";

export interface CreateEvaluationInput {
  sessionId: string;
  attemptId: string;
  score: number;
  conceptualScore: number;
  technicalDepthScore: number;
  practicalApplicationScore: number;
  problemSolvingScore: number;
  communicationScore: number;
  correctPoints: Prisma.InputJsonValue;
  incorrectPoints: Prisma.InputJsonValue;
  missingConcepts: Prisma.InputJsonValue;
  evidence: Prisma.InputJsonValue;
  misconceptions: Prisma.InputJsonValue;
  hiringExpectation: string;
  confidence: number;
  evaluatorModel: string;
  promptVersion: string;
}

export interface UpsertReportInput {
  sessionId: string;
  type: ReportType;
  totalScore: number;
  maxScore: number;
  recommendation?: HiringRecommendation;
  summaryJson: Prisma.InputJsonValue;
  evaluatorModel: string;
  promptVersion: string;
}

export class EvaluationRepository {
  constructor(private readonly db: PrismaClient) {}

  async createEvaluation(input: CreateEvaluationInput): Promise<QuestionEvaluation> {
    try {
      return await this.db.questionEvaluation.create({
        data: {
          sessionId: input.sessionId,
          attemptId: input.attemptId,
          score: input.score,
          conceptualScore: input.conceptualScore,
          technicalDepthScore: input.technicalDepthScore,
          practicalApplicationScore: input.practicalApplicationScore,
          problemSolvingScore: input.problemSolvingScore,
          communicationScore: input.communicationScore,
          correctPoints: input.correctPoints,
          incorrectPoints: input.incorrectPoints,
          missingConcepts: input.missingConcepts,
          evidence: input.evidence,
          misconceptions: input.misconceptions,
          hiringExpectation: input.hiringExpectation,
          confidence: input.confidence,
          evaluatorModel: input.evaluatorModel,
          promptVersion: input.promptVersion,
        },
      });
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async findBySession(sessionId: string): Promise<QuestionEvaluation[]> {
    try {
      return await this.db.questionEvaluation.findMany({
        where: { sessionId },
        orderBy: { createdAt: "asc" },
      });
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async upsertReport(input: UpsertReportInput): Promise<InterviewReport> {
    try {
      return await this.db.interviewReport.upsert({
        where: {
          sessionId_type: {
            sessionId: input.sessionId,
            type: input.type,
          },
        },
        create: {
          sessionId: input.sessionId,
          type: input.type,
          totalScore: input.totalScore,
          maxScore: input.maxScore,
          recommendation: input.recommendation ?? null,
          summaryJson: input.summaryJson,
          evaluatorModel: input.evaluatorModel,
          promptVersion: input.promptVersion,
        },
        update: {
          totalScore: input.totalScore,
          maxScore: input.maxScore,
          recommendation: input.recommendation ?? null,
          summaryJson: input.summaryJson,
          evaluatorModel: input.evaluatorModel,
          promptVersion: input.promptVersion,
        },
      });
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async findReportsBySession(sessionId: string): Promise<InterviewReport[]> {
    try {
      return await this.db.interviewReport.findMany({
        where: { sessionId },
        orderBy: { createdAt: "asc" },
      });
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }
}
