import request from "supertest";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { loadEnv } from "../config/env.js";
import { createPrismaClient } from "../database/client.js";
import { INTERVIEW_MODULES } from "@ai-interviewer/interview-content";
import { InterviewService } from "./interviews/interview.service.js";
import {
  CandidateRepository,
  InterviewModuleRepository,
  InterviewSessionRepository,
  TranscriptRepository,
} from "../database/repositories/index.js";
import type { EvaluationService } from "./evaluations/evaluation.service.js";

const testDatabaseUrl = process.env.DATABASE_URL;

describe.runIf(Boolean(testDatabaseUrl))("E2E 20-question reliability and concurrency", () => {
  const prisma = createPrismaClient(testDatabaseUrl);
  const env = loadEnv({
    NODE_ENV: "test",
    PORT: "4000",
    LOG_LEVEL: "silent",
    CORS_ORIGIN: "http://localhost:3000",
    MOCK_MODE: "true",
    DATABASE_URL: testDatabaseUrl,
  });

  const unique = `rel-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const allSlugs = INTERVIEW_MODULES.map((m) => m.slug);
  let candidateId = "";
  let sessionId = "";
  let failSessionId = "";

  beforeAll(async () => {
    await prisma.$connect();
  });

  afterAll(async () => {
    for (const id of [sessionId, failSessionId]) {
      if (id) await prisma.interviewSession.deleteMany({ where: { id } });
    }
    if (candidateId) await prisma.candidateProfile.deleteMany({ where: { id: candidateId } });
    await prisma.$disconnect();
  });

  it("completes all 20 seeded questions, survives simulated restart, handles concurrency, and produces Round 1 + Final reports", async () => {
    let app = createApp({ env, prisma });

    const candidateRes = await request(app)
      .post("/api/v1/candidates")
      .send({
        fullName: "Reliability Candidate",
        email: `${unique}@example.test`,
        targetRole: "Backend Engineer",
        experienceLevel: "MID",
        techStack: ["Node.js", "PostgreSQL", "Redis"],
      });
    expect(candidateRes.status).toBe(201);
    candidateId = candidateRes.body.data.id;

    const createRes = await request(app).post("/api/v1/interviews").send({
      candidateId,
      mode: "REALISTIC",
      moduleSlugs: allSlugs,
      transcriptConsentGranted: true,
    });
    expect(createRes.status).toBe(201);
    expect(createRes.body.data.totalQuestions).toBe(20);
    sessionId = createRes.body.data.id;

    const startRes = await request(app).post(`/api/v1/interviews/${sessionId}/start`);
    expect(startRes.status).toBe(200);
    expect(startRes.body.data.question.order).toBe(1);

    for (let order = 1; order <= 20; order++) {
      // Simulate concurrent duplicate answers on Q3
      if (order === 3) {
        const [r1, r2] = await Promise.all([
          request(app)
            .post(`/api/v1/interviews/${sessionId}/answers`)
            .send({
              content:
                "TypeScript types are erased at runtime, so we validate JSON bodies with Zod schemas because runtime safety prevents invalid payloads in production.",
              idempotencyKey: `race-ans-${unique}`,
            }),
          request(app)
            .post(`/api/v1/interviews/${sessionId}/answers`)
            .send({
              content:
                "TypeScript types are erased at runtime, so we validate JSON bodies with Zod schemas because runtime safety prevents invalid payloads in production.",
              idempotencyKey: `race-ans-${unique}`,
            }),
        ]);
        expect([200, 201]).toContain(r1.status);
        expect([200, 201]).toContain(r2.status);
      } else {
        const ansRes = await request(app)
          .post(`/api/v1/interviews/${sessionId}/answers`)
          .send({
            content: `Detailed engineering answer for question ${order} covering postgres transactions, index design, idempotency keys, and production trade-offs because correctness matters.`,
            idempotencyKey: `q-${order}-${unique}`,
          });
        expect(ansRes.status).toBe(201);
      }

      // Simulate backend restart right after Q5 answer
      if (order === 5) {
        app = createApp({ env, prisma });
        const recovered = await request(app).get(
          `/api/v1/interviews/${sessionId}/current-question`,
        );
        expect(recovered.status).toBe(200);
        expect(recovered.body.data.question.order).toBe(5);
      }

      // Simulate concurrent complete-question requests on Q7
      if (order === 7) {
        const [c1, c2] = await Promise.all([
          request(app)
            .post(`/api/v1/interviews/${sessionId}/complete-question`)
            .send({ questionOrder: 7, idempotencyKey: `done-7-${unique}` }),
          request(app)
            .post(`/api/v1/interviews/${sessionId}/complete-question`)
            .send({ questionOrder: 7, idempotencyKey: `done-7-${unique}` }),
        ]);
        expect(c1.status).toBe(200);
        expect(c2.status).toBe(200);
        const stateAfter = await request(app).get(`/api/v1/interviews/${sessionId}`);
        expect(stateAfter.body.data.currentOrder).toBe(8);
      } else {
        const doneRes = await request(app)
          .post(`/api/v1/interviews/${sessionId}/complete-question`)
          .send({ questionOrder: order, idempotencyKey: `done-${order}-${unique}` });
        expect(doneRes.status).toBe(200);
        if (order === 10) {
          expect(doneRes.body.data.round1JustCompleted).toBe(true);
          const r1Report = await request(app).get(`/api/v1/interviews/${sessionId}/report`);
          expect(r1Report.status).toBe(200);
          expect(r1Report.body.data.round1Available).toBe(true);
          expect(r1Report.body.data.finalAvailable).toBe(false);
          expect(
            r1Report.body.data.reports.some((r: { type: string }) => r.type === "ROUND_1"),
          ).toBe(true);
        }
      }
    }

    // Final report & evaluations check
    const finalReport = await request(app).get(`/api/v1/interviews/${sessionId}/report`);
    expect(finalReport.status).toBe(200);
    expect(finalReport.body.data.status).toBe("COMPLETED");
    expect(finalReport.body.data.round1Available).toBe(true);
    expect(finalReport.body.data.finalAvailable).toBe(true);
    expect(finalReport.body.data.reports).toHaveLength(2);
    expect(finalReport.body.data.questionEvaluations).toHaveLength(20);

    const finalDoc = finalReport.body.data.reports.find(
      (r: { type: string }) => r.type === "FINAL",
    );
    expect(finalDoc.maxScore).toBe(200);
    expect(["STRONG_HIRE", "HIRE", "BORDERLINE", "NOT_YET_READY"]).toContain(
      finalDoc.recommendation,
    );
  });

  it("advances safely even when evaluation provider throws an error", async () => {
    const failingEval = {
      evaluateAttempt: async () => {
        throw new Error("Simulated LLM outage");
      },
      generateRound1Report: async () => {
        throw new Error("Simulated LLM outage");
      },
      generateFinalReport: async () => {
        throw new Error("Simulated LLM outage");
      },
    } as unknown as EvaluationService;

    const service = new InterviewService(
      new CandidateRepository(prisma),
      new InterviewModuleRepository(prisma),
      new InterviewSessionRepository(prisma),
      new TranscriptRepository(prisma),
      failingEval,
    );

    const session = await service.create({
      candidateId,
      mode: "PRACTICE",
      moduleSlugs: ["node-runtime"],
      transcriptConsentGranted: true,
    });
    failSessionId = session.id;

    await service.start(session.id);
    await service.submitAnswer(session.id, { content: "Answer despite outage" });
    const completed = await service.completeQuestion(session.id, { questionOrder: 1 });
    expect(completed.completedOrder).toBe(1);
    expect(completed.current.question?.order).toBe(2);
  });
});
