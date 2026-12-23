import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createPrismaClient } from "../client.js";
import {
  CandidateRepository,
  EvaluationRepository,
  InterviewModuleRepository,
  InterviewSessionRepository,
  TranscriptRepository,
} from "./index.js";

const testDatabaseUrl = process.env.DATABASE_URL;

describe.runIf(Boolean(testDatabaseUrl))("PostgreSQL repositories integration", () => {
  const prisma = createPrismaClient(testDatabaseUrl);
  const candidateRepo = new CandidateRepository(prisma);
  const moduleRepo = new InterviewModuleRepository(prisma);
  const sessionRepo = new InterviewSessionRepository(prisma);
  const transcriptRepo = new TranscriptRepository(prisma);
  const evalRepo = new EvaluationRepository(prisma);

  const uniqueSuffix = `test-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  let candidateId = "";
  let moduleId = "";
  let questionId = "";
  let sessionId = "";
  let attemptId = "";

  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    if (sessionId) {
      await prisma.interviewSession.deleteMany({ where: { id: sessionId } });
    }
    if (questionId) {
      await prisma.interviewQuestion.deleteMany({ where: { id: questionId } });
    }
    if (moduleId) {
      await prisma.interviewModule.deleteMany({ where: { id: moduleId } });
    }
    if (candidateId) {
      await prisma.candidateProfile.deleteMany({ where: { id: candidateId } });
    }
    await prisma.$disconnect();
  });

  it("creates, updates, and enforces unique email on candidate profiles", async () => {
    const email = `${uniqueSuffix}@example.test`;
    const created = await candidateRepo.create({
      fullName: "Test Candidate",
      email,
      targetRole: "Backend Engineer",
      experienceLevel: "JUNIOR",
      techStack: ["Node.js", "PostgreSQL"],
    });
    candidateId = created.id;

    const updated = await candidateRepo.update(created.id, {
      targetRole: "Senior Backend Engineer",
      experienceLevel: "SENIOR",
    });
    expect(updated.targetRole).toBe("Senior Backend Engineer");
    expect(updated.experienceLevel).toBe("SENIOR");

    await expect(
      candidateRepo.create({
        fullName: "Duplicate Candidate",
        email,
        targetRole: "Backend Engineer",
        experienceLevel: "JUNIOR",
      }),
    ).rejects.toMatchObject({ statusCode: 409, code: "CONFLICT" });
  });

  it("persists session, attempts, idempotent transcripts, evaluations, and reports", async () => {
    const mod = await moduleRepo.upsertModule({
      slug: `fixture-mod-${uniqueSuffix}`,
      title: "Fixture Module",
      description: "Synthetic integration test module",
    });
    moduleId = mod.id;

    const question = await moduleRepo.upsertQuestion({
      externalKey: `fixture-q-${uniqueSuffix}`,
      moduleId: mod.id,
      round: 1,
      defaultOrder: 1,
      topic: "Synthetic Topic",
      difficulty: "MEDIUM",
      candidatePrompt: "Synthetic candidate prompt.",
      tags: ["fixture"],
      followUpQuestions: ["Synthetic follow-up?"],
      evaluationCriteria: { conceptual: ["criterion"] },
      expectedSignals: ["signal"],
      commonMisconceptions: ["misconception"],
    });
    questionId = question.id;

    const session = await sessionRepo.createWithQuestions({
      candidateId,
      targetRole: "Backend Engineer",
      experienceLevel: "MID",
      mode: "REALISTIC",
      moduleIds: [mod.id],
      questionSequence: [{ questionId: question.id, round: 1, order: 1 }],
      transcriptConsentGranted: true,
    });
    sessionId = session.id;
    expect(session.status).toBe("READY");
    expect(session.questionAttempts).toHaveLength(1);
    attemptId = session.questionAttempts[0]!.id;

    const firstTranscript = await transcriptRepo.append({
      sessionId,
      attemptId,
      speaker: "CANDIDATE",
      kind: "ANSWER",
      content: "Synthetic answer text.",
      idempotencyKey: `ans-${uniqueSuffix}`,
    });
    const duplicateTranscript = await transcriptRepo.append({
      sessionId,
      attemptId,
      speaker: "CANDIDATE",
      kind: "ANSWER",
      content: "Synthetic answer text.",
      idempotencyKey: `ans-${uniqueSuffix}`,
    });

    expect(firstTranscript.deduplicated).toBe(false);
    expect(duplicateTranscript.deduplicated).toBe(true);
    expect(duplicateTranscript.entry.id).toBe(firstTranscript.entry.id);

    const list = await transcriptRepo.listBySession(sessionId);
    expect(list).toHaveLength(1);

    const evaluation = await evalRepo.createEvaluation({
      sessionId,
      attemptId,
      score: 8,
      conceptualScore: 2,
      technicalDepthScore: 1.5,
      practicalApplicationScore: 1.5,
      problemSolvingScore: 1.5,
      communicationScore: 1.5,
      correctPoints: ["Clear explanation"],
      incorrectPoints: [],
      missingConcepts: ["Edge case"],
      evidence: ["Synthetic answer text."],
      misconceptions: [],
      hiringExpectation: "Meets expectations",
      confidence: 0.85,
      evaluatorModel: "mock-evaluator-v1",
      promptVersion: "v1",
    });
    expect(evaluation.score).toBe(8);

    await expect(
      evalRepo.createEvaluation({
        sessionId,
        attemptId,
        score: 9,
        conceptualScore: 2,
        technicalDepthScore: 2,
        practicalApplicationScore: 2,
        problemSolvingScore: 1.5,
        communicationScore: 1.5,
        correctPoints: [],
        incorrectPoints: [],
        missingConcepts: [],
        evidence: [],
        misconceptions: [],
        hiringExpectation: "Duplicate attempt",
        confidence: 0.5,
        evaluatorModel: "mock-evaluator-v1",
        promptVersion: "v1",
      }),
    ).rejects.toMatchObject({ statusCode: 409, code: "CONFLICT" });

    const report = await evalRepo.upsertReport({
      sessionId,
      type: "ROUND_1",
      totalScore: 8,
      maxScore: 100,
      summaryJson: { strengths: ["Clear"] },
      evaluatorModel: "mock-evaluator-v1",
      promptVersion: "v1",
    });
    expect(report.type).toBe("ROUND_1");

    const updatedReport = await evalRepo.upsertReport({
      sessionId,
      type: "ROUND_1",
      totalScore: 80,
      maxScore: 100,
      summaryJson: { strengths: ["Very clear"] },
      evaluatorModel: "mock-evaluator-v1",
      promptVersion: "v1",
    });
    expect(updatedReport.id).toBe(report.id);
    expect(updatedReport.totalScore).toBe(80);
  });
});
