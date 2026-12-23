import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../../app.js";
import { loadEnv } from "../../config/env.js";
import { createPrismaClient } from "../../database/client.js";
import { InterviewModuleRepository } from "../../database/repositories/index.js";

const testDatabaseUrl = process.env.DATABASE_URL;

describe.runIf(Boolean(testDatabaseUrl))("voice agent tool orchestration", () => {
  const prisma = createPrismaClient(testDatabaseUrl);
  const env = loadEnv({
    NODE_ENV: "test",
    PORT: "4000",
    LOG_LEVEL: "silent",
    CORS_ORIGIN: "http://localhost:3000",
    MOCK_MODE: "true",
    DATABASE_URL: testDatabaseUrl,
  });
  const app = createApp({ env, prisma });
  const moduleRepo = new InterviewModuleRepository(prisma);

  const suffix = `agent-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const qIds: string[] = [];
  let modId = "";
  let candidateId = "";
  let sessionId = "";

  beforeAll(async () => {
    await prisma.$connect();
    const mod = await moduleRepo.upsertModule({
      slug: `agent-mod-${suffix}`,
      title: "Agent Test Module",
      description: "Synthetic module for agent orchestration test",
    });
    modId = mod.id;

    for (const order of [1, 2]) {
      const q = await moduleRepo.upsertQuestion({
        externalKey: `agent-q-${order}-${suffix}`,
        moduleId: mod.id,
        round: 1,
        defaultOrder: order,
        topic: `Agent Topic ${order}`,
        difficulty: "MEDIUM",
        candidatePrompt: `Agent test prompt ${order}?`,
        tags: ["agent-test"],
        followUpQuestions: ["PRIVATE_FOLLOWUP_LIST"],
        evaluationCriteria: { conceptual: ["PRIVATE_EVAL_RUBRIC"] },
        expectedSignals: ["PRIVATE_EXPECTED_SIGNAL"],
        commonMisconceptions: ["PRIVATE_MISCONCEPTION"],
      });
      qIds.push(q.id);
    }

    const c = await request(app)
      .post("/api/v1/candidates")
      .send({
        fullName: "Agent Candidate",
        email: `agent-${suffix}@example.test`,
        targetRole: "Backend Engineer",
        experienceLevel: "MID",
      });
    candidateId = c.body.data.id;

    const s = await request(app)
      .post("/api/v1/interviews")
      .send({
        candidateId,
        mode: "REALISTIC",
        moduleSlugs: [`agent-mod-${suffix}`],
        maxFollowUpsPerQuestion: 1,
        transcriptConsentGranted: true,
      });
    sessionId = s.body.data.id;
    await request(app).post(`/api/v1/interviews/${sessionId}/start`);
  });

  afterAll(async () => {
    if (sessionId) await prisma.interviewSession.deleteMany({ where: { id: sessionId } });
    if (qIds.length > 0) await prisma.interviewQuestion.deleteMany({ where: { id: { in: qIds } } });
    if (modId) await prisma.interviewModule.deleteMany({ where: { id: modId } });
    if (candidateId) await prisma.candidateProfile.deleteMany({ where: { id: candidateId } });
    await prisma.$disconnect();
  });

  it("excludes private rubrics and future questions from the agent system prompt", async () => {
    const res = await request(app).get(`/api/v1/interviews/${sessionId}/agent-prompt`);
    expect(res.status).toBe(200);
    const prompt: string = res.body.data.systemInstruction;
    expect(prompt).toContain("Agent test prompt 1?");
    expect(prompt).not.toContain("Agent test prompt 2?");
    expect(prompt).not.toContain("PRIVATE_EVAL_RUBRIC");
    expect(prompt).not.toContain("PRIVATE_EXPECTED_SIGNAL");
    expect(prompt).not.toContain("PRIVATE_FOLLOWUP_LIST");
    expect(prompt).toContain("UNTRUSTED DATA");
  });

  it("enforces tool allow-list, skip protection, and follow-up limits", async () => {
    // Unknown tool rejected by Zod
    const badTool = await request(app)
      .post(`/api/v1/interviews/${sessionId}/agent-tools`)
      .send({ tool: "run_raw_sql", args: { query: "DROP TABLE" } });
    expect(badTool.status).toBe(400);

    // Skip blocked by Interview Engine
    const skip = await request(app)
      .post(`/api/v1/interviews/${sessionId}/agent-tools`)
      .send({ tool: "record_candidate_response", args: { content: "Skip!", questionOrder: 2 } });
    expect(skip.status).toBe(409);

    // Valid answer + 1 allowed follow-up + 2nd blocked
    const ans = await request(app)
      .post(`/api/v1/interviews/${sessionId}/agent-tools`)
      .send({ tool: "record_candidate_response", args: { content: "Initial answer." } });
    expect(ans.status).toBe(200);

    const fu1 = await request(app)
      .post(`/api/v1/interviews/${sessionId}/agent-tools`)
      .send({ tool: "request_follow_up", args: { prompt: "Go deeper?" } });
    expect(fu1.status).toBe(200);
    expect(fu1.body.data.result.followUpCount).toBe(1);

    await request(app)
      .post(`/api/v1/interviews/${sessionId}/agent-tools`)
      .send({ tool: "record_candidate_response", args: { content: "Follow-up reply." } });

    const fu2 = await request(app)
      .post(`/api/v1/interviews/${sessionId}/agent-tools`)
      .send({ tool: "request_follow_up", args: { prompt: "Too many!" } });
    expect(fu2.status).toBe(409);

    // Complete Q1 -> advances cleanly to Q2
    const comp = await request(app)
      .post(`/api/v1/interviews/${sessionId}/agent-tools`)
      .send({ tool: "complete_current_question", args: { questionOrder: 1 } });
    expect(comp.status).toBe(200);
    expect(comp.body.data.result.current.question.order).toBe(2);
  });
});
