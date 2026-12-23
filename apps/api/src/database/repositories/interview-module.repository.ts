import type {
  Difficulty,
  InterviewModule,
  InterviewQuestion,
  Prisma,
  PrismaClient,
} from "@prisma/client";
import { mapDatabaseError } from "../errors.js";

export interface UpsertModuleInput {
  slug: string;
  title: string;
  description: string;
  sourceFile?: string;
  isActive?: boolean;
}

export interface UpsertQuestionInput {
  externalKey: string;
  moduleId: string;
  round: number;
  defaultOrder: number;
  topic: string;
  difficulty: Difficulty;
  candidatePrompt: string;
  context?: string;
  codeSnippet?: string;
  tags: string[];
  followUpQuestions: Prisma.InputJsonValue;
  evaluationCriteria: Prisma.InputJsonValue;
  expectedSignals: Prisma.InputJsonValue;
  commonMisconceptions: Prisma.InputJsonValue;
}

export class InterviewModuleRepository {
  constructor(private readonly db: PrismaClient) {}

  async upsertModule(input: UpsertModuleInput): Promise<InterviewModule> {
    try {
      return await this.db.interviewModule.upsert({
        where: { slug: input.slug },
        create: {
          slug: input.slug,
          title: input.title,
          description: input.description,
          sourceFile: input.sourceFile ?? null,
          isActive: input.isActive ?? true,
        },
        update: {
          title: input.title,
          description: input.description,
          sourceFile: input.sourceFile ?? null,
          ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        },
      });
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async findBySlugs(slugs: string[]): Promise<InterviewModule[]> {
    try {
      return await this.db.interviewModule.findMany({
        where: { slug: { in: slugs }, isActive: true },
        orderBy: { slug: "asc" },
      });
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async upsertQuestion(input: UpsertQuestionInput): Promise<InterviewQuestion> {
    try {
      return await this.db.interviewQuestion.upsert({
        where: { externalKey: input.externalKey },
        create: {
          externalKey: input.externalKey,
          moduleId: input.moduleId,
          round: input.round,
          defaultOrder: input.defaultOrder,
          topic: input.topic,
          difficulty: input.difficulty,
          candidatePrompt: input.candidatePrompt,
          context: input.context ?? null,
          codeSnippet: input.codeSnippet ?? null,
          tags: input.tags,
          followUpQuestions: input.followUpQuestions,
          evaluationCriteria: input.evaluationCriteria,
          expectedSignals: input.expectedSignals,
          commonMisconceptions: input.commonMisconceptions,
        },
        update: {
          moduleId: input.moduleId,
          round: input.round,
          defaultOrder: input.defaultOrder,
          topic: input.topic,
          difficulty: input.difficulty,
          candidatePrompt: input.candidatePrompt,
          context: input.context ?? null,
          codeSnippet: input.codeSnippet ?? null,
          tags: input.tags,
          followUpQuestions: input.followUpQuestions,
          evaluationCriteria: input.evaluationCriteria,
          expectedSignals: input.expectedSignals,
          commonMisconceptions: input.commonMisconceptions,
        },
      });
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async listQuestionsByModuleIds(moduleIds: string[]): Promise<InterviewQuestion[]> {
    try {
      return await this.db.interviewQuestion.findMany({
        where: { moduleId: { in: moduleIds } },
        orderBy: [{ round: "asc" }, { defaultOrder: "asc" }],
      });
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }
}
