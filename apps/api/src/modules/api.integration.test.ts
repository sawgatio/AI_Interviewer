import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { loadEnv } from "../config/env.js";
import { createPrismaClient } from "../database/client.js";
import { InterviewModuleRepository } from "../database/repositories/index.js";

const testDatabaseUrl = process.env.DATABASE_URL;

describe.runIf(Boolean(testDatabaseUrl))("REST API v1 integration", () => {
  const prisma = createPrismaClient(testDatabaseUrl);
  const env = loadEnv({
    NODE_ENV: "test",
    PORT: "4000",
    LOG_LEVEL: "silent",
    CORS_ORIGIN: "http://localhost:3000",
    MOCK_MODE: "true",
    DATABASE_URL: testDatabaseUrl,
    VOICE_PROVIDER: "mock",
    EVALUATION_PROVIDER: "mock",
  });
  const app = createApp({ env, prisma });
  const moduleRepo = new InterviewModuleRepository(prisma);

  const uniqueSuffix = `api-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const createdQuestionIds: string[] = [];
  let moduleId = "";
  let moduleSlug = "";
  let candidateId = "";
  let otherCandidateId = "";
  let sessionId = "";
  let voiceSessionId = "";

  beforeAll(async () => {
    await prisma.$connect();
    moduleSlug = `api-fixture-${uniqueSuffix}`;
    const mod = await moduleRepo.upsertModule({
      slug: moduleSlug,
      title: "API Fixture Module",
      description: "Synthetic module for REST API integration tests",
    });
    moduleId = mod.id;

    for (const order of [1, 2]) {
      const q = await moduleRepo.upsertQuestion({
        externalKey: `api-q-${order}-${uniqueSuffix}`,
        moduleId: mod.id,
        round: 1,
        defaultOrder: order,
        topic: `Topic ${order}`,
        difficulty: "MEDIUM",
        candidatePrompt: `Synthetic prompt ${order}?`,
        tags: ["api-test"],
        followUpQuestions: ["SECRET_FOLLOW_UP"],
        evaluationCriteria: { conceptual: ["SECRET_RUBRIC"] },
        expectedSignals: ["SECRET_SIGNAL"],
        commonMisconceptions: ["SECRET_MISCONCEPTION"],
      });
      createdQuestionIds.push(q.id);
    }
  });

  afterAll(async () => {
    if (sessionId) {
      await prisma.interviewSession.deleteMany({ where: { id: sessionId } });
    }
    if (createdQuestionIds.length > 0) {
      await prisma.interviewQuestion.deleteMany({ where: { id: { in: createdQuestionIds } } });
    }
    if (moduleId) {
      await prisma.interviewModule.deleteMany({ where: { id: moduleId } });
    }
    for (const id of [candidateId, otherCandidateId]) {
      if (id) {
        await prisma.candidateProfile.deleteMany({ where: { id } });
      }
    }
    await prisma.$disconnect();
  });

  it("reports connected database in /api/v1/health", async () => {
    const res = await request(app).get("/api/v1/health");
    expect(res.status).toBe(200);
    expect(res.body.database).toBe("connected");
    expect(res.body.status).toBe("ok");
  });

  it("supports full interview API lifecycle without leaking private rubrics", async () => {
    const c1 = await request(app)
      .post("/api/v1/candidates")
      .send({
        fullName: "Alice Backend",
        email: `alice-${uniqueSuffix}@example.test`,
        targetRole: "Backend Engineer",
        experienceLevel: "JUNIOR",
        techStack: ["Node.js", "PostgreSQL"],
      });
    expect(c1.status).toBe(201);
    candidateId = c1.body.data.id;

    const c2 = await request(app)
      .post("/api/v1/candidates")
      .send({
        fullName: "Bob Other",
        email: `bob-${uniqueSuffix}@example.test`,
        targetRole: "Backend Engineer",
        experienceLevel: "MID",
      });
    expect(c2.status).toBe(201);
    otherCandidateId = c2.body.data.id;

    const created = await request(app)
      .post("/api/v1/interviews")
      .send({
        candidateId,
        mode: "REALISTIC",
        moduleSlugs: [moduleSlug],
        maxFollowUpsPerQuestion: 2,
        transcriptConsentGranted: true,
      });
    expect(created.status).toBe(201);
    sessionId = created.body.data.id;
    expect(created.body.data.status).toBe("READY");

    // Ownership enforcement
    const forbidden = await request(app)
      .get(`/api/v1/interviews/${sessionId}`)
      .set("x-candidate-id", otherCandidateId);
    expect(forbidden.status).toBe(403);

    // Start interview
    const started = await request(app)
      .post(`/api/v1/interviews/${sessionId}/start`)
      .set("x-candidate-id", candidateId);
    expect(started.status).toBe(200);
    expect(started.body.data.status).toBe("IN_PROGRESS");
    expect(started.body.data.question.candidatePrompt).toBe("Synthetic prompt 1?");

    // Ensure private rubric/expected answers never leak
    const rawQuestionJson = JSON.stringify(started.body.data.question);
    expect(rawQuestionJson).not.toContain("SECRET_RUBRIC");
    expect(rawQuestionJson).not.toContain("SECRET_SIGNAL");
    expect(rawQuestionJson).not.toContain("SECRET_FOLLOW_UP");
    expect(rawQuestionJson).not.toContain("SECRET_MISCONCEPTION");

    // Reject skip attempt
    const skipRes = await request(app)
      .post(`/api/v1/interviews/${sessionId}/answers`)
      .set("x-candidate-id", candidateId)
      .send({ content: "Trying to skip", questionOrder: 2 });
    expect(skipRes.status).toBe(409);

    // Submit answer + idempotent retry
    const ans1 = await request(app)
      .post(`/api/v1/interviews/${sessionId}/answers`)
      .set("x-candidate-id", candidateId)
      .send({ content: "My answer to question 1", idempotencyKey: `k1-${uniqueSuffix}` });
    expect(ans1.status).toBe(201);
    expect(ans1.body.data.deduplicated).toBe(false);

    const ans1Dup = await request(app)
      .post(`/api/v1/interviews/${sessionId}/answers`)
      .set("x-candidate-id", candidateId)
      .send({ content: "My answer to question 1", idempotencyKey: `k1-${uniqueSuffix}` });
    expect(ans1Dup.status).toBe(200);
    expect(ans1Dup.body.data.deduplicated).toBe(true);

    // Follow-up does not increment main question order
    const fu = await request(app)
      .post(`/api/v1/interviews/${sessionId}/follow-ups`)
      .set("x-candidate-id", candidateId)
      .send({ prompt: "Why does that happen?", idempotencyKey: `fu1-${uniqueSuffix}` });
    expect(fu.status).toBe(201);
    expect(fu.body.data.followUpCount).toBe(1);

    // Complete Q1 -> advances to Q2
    const comp1 = await request(app)
      .post(`/api/v1/interviews/${sessionId}/complete-question`)
      .set("x-candidate-id", candidateId)
      .send({ questionOrder: 1, idempotencyKey: `c1-${uniqueSuffix}` });
    expect(comp1.status).toBe(200);
    expect(comp1.body.data.current.question.order).toBe(2);

    // Pause & resume preserves Q2
    const paused = await request(app)
      .post(`/api/v1/interviews/${sessionId}/pause`)
      .set("x-candidate-id", candidateId);
    expect(paused.status).toBe(200);
    expect(paused.body.data.status).toBe("PAUSED");

    const resumed = await request(app)
      .post(`/api/v1/interviews/${sessionId}/resume`)
      .set("x-candidate-id", candidateId);
    expect(resumed.status).toBe(200);
    expect(resumed.body.data.question.order).toBe(2);

    // Mock voice session create & delete
    const voiceCreate = await request(app)
      .post("/api/v1/voice/sessions")
      .set("x-candidate-id", candidateId)
      .send({ interviewSessionId: sessionId });
    expect(voiceCreate.status).toBe(201);
    expect(voiceCreate.body.data.mockMode).toBe(true);
    voiceSessionId = voiceCreate.body.data.id;

    const voiceDelete = await request(app)
      .delete(`/api/v1/voice/sessions/${voiceSessionId}`)
      .set("x-candidate-id", candidateId);
    expect(voiceDelete.status).toBe(200);
    expect(voiceDelete.body.data.status).toBe("CLOSED");

    // Transcript & mode-gated report
    const transcript = await request(app)
      .get(`/api/v1/interviews/${sessionId}/transcript`)
      .set("x-candidate-id", candidateId);
    expect(transcript.status).toBe(200);
    expect(transcript.body.data.length).toBeGreaterThanOrEqual(4);

    const report = await request(app)
      .get(`/api/v1/interviews/${sessionId}/report`)
      .set("x-candidate-id", candidateId);
    expect(report.status).toBe(200);
    expect(report.body.data.round1Available).toBe(false);
    expect(report.body.data.finalAvailable).toBe(false);
    expect(report.body.data.questionEvaluations).toHaveLength(0);

    // End early
    const ended = await request(app)
      .post(`/api/v1/interviews/${sessionId}/end`)
      .set("x-candidate-id", candidateId);
    expect(ended.status).toBe(200);
    expect(ended.body.data.status).toBe("ABANDONED");
  });

  it("validates malformed payloads with Zod (400)", async () => {
    const res = await request(app).post("/api/v1/candidates").send({ fullName: "" });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("VALIDATION_ERROR");
  });
});
