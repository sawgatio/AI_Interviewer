import type { CandidateProfile } from "@prisma/client";
import type { CreateCandidateRequest, UpdateCandidateRequest } from "@ai-interviewer/contracts";
import type { CandidateRepository } from "../../database/repositories/index.js";
import { notFoundError } from "../../shared/errors.js";

export class CandidateService {
  constructor(private readonly candidateRepo: CandidateRepository) {}

  async create(input: CreateCandidateRequest): Promise<CandidateProfile> {
    return this.candidateRepo.create({
      fullName: input.fullName,
      ...(input.email !== undefined ? { email: input.email } : {}),
      ...(input.currentRole !== undefined ? { currentRole: input.currentRole } : {}),
      ...(input.yearsOfExperience !== undefined
        ? { yearsOfExperience: input.yearsOfExperience }
        : {}),
      targetRole: input.targetRole,
      experienceLevel: input.experienceLevel,
      ...(input.techStack !== undefined ? { techStack: input.techStack } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
    });
  }

  async list(): Promise<CandidateProfile[]> {
    return this.candidateRepo.findAll();
  }

  async getById(id: string): Promise<CandidateProfile> {
    const candidate = await this.candidateRepo.findById(id);
    if (!candidate) {
      throw notFoundError(`Candidate ${id} not found`);
    }
    return candidate;
  }

  async update(id: string, input: UpdateCandidateRequest): Promise<CandidateProfile> {
    return this.candidateRepo.update(id, {
      ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
      ...(input.email !== undefined ? { email: input.email } : {}),
      ...(input.currentRole !== undefined ? { currentRole: input.currentRole } : {}),
      ...(input.yearsOfExperience !== undefined
        ? { yearsOfExperience: input.yearsOfExperience }
        : {}),
      ...(input.targetRole !== undefined ? { targetRole: input.targetRole } : {}),
      ...(input.experienceLevel !== undefined ? { experienceLevel: input.experienceLevel } : {}),
      ...(input.techStack !== undefined ? { techStack: input.techStack } : {}),
      ...(input.notes !== undefined ? { notes: input.notes } : {}),
    });
  }
}
