import type { CandidateProfile, ExperienceLevel, PrismaClient } from "@prisma/client";
import { mapDatabaseError } from "../errors.js";

export interface CreateCandidateInput {
  fullName: string;
  email?: string;
  currentRole?: string;
  yearsOfExperience?: number;
  targetRole: string;
  experienceLevel: ExperienceLevel;
  techStack?: string[];
  notes?: string;
}

export interface UpdateCandidateInput {
  fullName?: string;
  email?: string | null;
  currentRole?: string | null;
  yearsOfExperience?: number;
  targetRole?: string;
  experienceLevel?: ExperienceLevel;
  techStack?: string[];
  notes?: string | null;
}

export class CandidateRepository {
  constructor(private readonly db: PrismaClient) {}

  async create(input: CreateCandidateInput): Promise<CandidateProfile> {
    try {
      return await this.db.candidateProfile.create({
        data: {
          fullName: input.fullName,
          email: input.email ?? null,
          currentRole: input.currentRole ?? null,
          yearsOfExperience: input.yearsOfExperience ?? 0,
          targetRole: input.targetRole,
          experienceLevel: input.experienceLevel,
          techStack: input.techStack ?? [],
          notes: input.notes ?? null,
        },
      });
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async findAll(): Promise<CandidateProfile[]> {
    try {
      return await this.db.candidateProfile.findMany({
        orderBy: { createdAt: "desc" },
      });
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async findById(id: string): Promise<CandidateProfile | null> {
    try {
      return await this.db.candidateProfile.findUnique({
        where: { id },
      });
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }

  async update(id: string, input: UpdateCandidateInput): Promise<CandidateProfile> {
    try {
      return await this.db.candidateProfile.update({
        where: { id },
        data: {
          ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
          ...(input.email !== undefined ? { email: input.email } : {}),
          ...(input.currentRole !== undefined ? { currentRole: input.currentRole } : {}),
          ...(input.yearsOfExperience !== undefined
            ? { yearsOfExperience: input.yearsOfExperience }
            : {}),
          ...(input.targetRole !== undefined ? { targetRole: input.targetRole } : {}),
          ...(input.experienceLevel !== undefined
            ? { experienceLevel: input.experienceLevel }
            : {}),
          ...(input.techStack !== undefined ? { techStack: input.techStack } : {}),
          ...(input.notes !== undefined ? { notes: input.notes } : {}),
        },
      });
    } catch (err) {
      throw mapDatabaseError(err);
    }
  }
}
