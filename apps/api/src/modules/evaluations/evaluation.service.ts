import type { HiringRecommendation, InterviewReport, QuestionEvaluation } from "@prisma/client";
import type {
  EvaluationRepository,
  InterviewSessionRepository,
  TranscriptRepository,
} from "../../database/repositories/index.js";
import { assertCandidateOwnership } from "../../shared/engine-errors.js";
import { conflictError, notFoundError } from "../../shared/errors.js";
import type { EvaluationProvider } from "./evaluation.provider.js";
import { EVALUATION_PROMPT_VERSION } from "./evaluation.schema.js";

function computeHiringRecommendation(
  totalScore: number,
  maxScore: number,
  misconceptionCount: number,
  round1Score: number,
): HiringRecommendation {
  const ratio = maxScore > 0 ? totalScore / maxScore : 0;
  // Do not rely purely on raw score: heavy misconceptions or weak fundamentals lower the bar.
  if (ratio >= 0.8 && misconceptionCount <= 1 && round1Score >= 70) {
    return "STRONG_HIRE";
  }
  if (ratio >= 0.65 && misconceptionCount <= 3 && round1Score >= 55) {
    return "HIRE";
  }
  if (ratio >= 0.45) {
    return "BORDERLINE";
  }
  return "NOT_YET_READY";
}

export class EvaluationService {
  constructor(
    private readonly provider: EvaluationProvider,
    private readonly sessionRepo: InterviewSessionRepository,
    private readonly transcriptRepo: TranscriptRepository,
    private readonly evaluationRepo: EvaluationRepository,
  ) {}

  async evaluateAttempt(
    sessionId: string,
    attemptId: string,
    requesterCandidateId?: string,
  ): Promise<QuestionEvaluation> {
    const session = await this.sessionRepo.findByIdWithDetails(sessionId);
    if (!session) {
      throw notFoundError(`Interview session ${sessionId} not found`);
    }
    assertCandidateOwnership(session.candidateId, requesterCandidateId);

    const attempt = session.questionAttempts.find((a) => a.id === attemptId);
    if (!attempt) {
      throw notFoundError(`Question attempt ${attemptId} not found`);
    }

    if (attempt.evaluation) {
      return attempt.evaluation;
    }

    const transcript = await this.transcriptRepo.listBySession(sessionId);
    const attemptLines = transcript
      .filter((entry) => entry.attemptId === attemptId)
      .map((entry) => ({
        speaker: entry.speaker,
        kind: entry.kind,
        content: entry.content,
      }));

    const result = await this.provider.evaluate({
      candidateProfile: {
        targetRole: session.targetRole,
        experienceLevel: session.experienceLevel,
      },
      question: {
        topic: attempt.question.topic,
        difficulty: attempt.question.difficulty,
        candidatePrompt: attempt.question.candidatePrompt,
        ...(attempt.question.context ? { context: attempt.question.context } : {}),
        ...(attempt.question.codeSnippet ? { codeSnippet: attempt.question.codeSnippet } : {}),
        evaluationCriteria: attempt.question.evaluationCriteria,
        expectedSignals: attempt.question.expectedSignals as string[],
        commonMisconceptions: attempt.question.commonMisconceptions as string[],
      },
      transcriptLines: attemptLines,
    });

    return this.evaluationRepo.createEvaluation({
      sessionId,
      attemptId,
      score: result.output.score,
      conceptualScore: result.output.dimensions.conceptual,
      technicalDepthScore: result.output.dimensions.technicalDepth,
      practicalApplicationScore: result.output.dimensions.practicalApplication,
      problemSolvingScore: result.output.dimensions.problemSolving,
      communicationScore: result.output.dimensions.communication,
      correctPoints: result.output.correctPoints,
      incorrectPoints: result.output.incorrectPoints,
      missingConcepts: result.output.missingConcepts,
      evidence: result.output.evidence,
      misconceptions: result.output.misconceptions,
      hiringExpectation: result.output.hiringExpectation,
      confidence: result.output.confidence,
      evaluatorModel: result.model,
      promptVersion: result.promptVersion,
    });
  }

  async generateRound1Report(
    sessionId: string,
    requesterCandidateId?: string,
  ): Promise<InterviewReport> {
    const session = await this.sessionRepo.findByIdWithDetails(sessionId);
    if (!session) {
      throw notFoundError(`Interview session ${sessionId} not found`);
    }
    assertCandidateOwnership(session.candidateId, requesterCandidateId);

    const round1Attempts = session.questionAttempts.filter((a) => a.round === 1);
    if (round1Attempts.length === 0) {
      throw conflictError("No Round 1 attempts found for this session");
    }

    const evaluations = await this.evaluationRepo.findBySession(sessionId);
    const r1Evals = evaluations.filter((ev) => round1Attempts.some((a) => a.id === ev.attemptId));
    const totalScore = Number(r1Evals.reduce((acc, ev) => acc + ev.score, 0).toFixed(2));
    const maxScore = 100;

    const scoredByTopic = round1Attempts.map((a) => ({
      order: a.order,
      topic: a.question.topic,
      score: r1Evals.find((e) => e.attemptId === a.id)?.score ?? 0,
    }));
    const sorted = [...scoredByTopic].sort((a, b) => b.score - a.score);
    const misconceptions = r1Evals.flatMap((e) => e.misconceptions as string[]);
    const missing = [...new Set(r1Evals.flatMap((e) => e.missingConcepts as string[]))];

    return this.evaluationRepo.upsertReport({
      sessionId,
      type: "ROUND_1",
      totalScore,
      maxScore,
      summaryJson: {
        questionScores: scoredByTopic,
        strongestAreas: sorted.slice(0, 3).map((s) => s.topic),
        weakestAreas: sorted.slice(-3).map((s) => s.topic),
        technicalMisconceptions: misconceptions,
        areasRequiringImprovement: missing.slice(0, 8),
        backendReadiness:
          totalScore >= 70
            ? "Strong fundamentals"
            : totalScore >= 50
              ? "Developing fundamentals"
              : "Needs foundational study",
      },
      evaluatorModel: this.provider.modelName,
      promptVersion: EVALUATION_PROMPT_VERSION,
    });
  }

  async generateFinalReport(
    sessionId: string,
    requesterCandidateId?: string,
  ): Promise<InterviewReport> {
    const session = await this.sessionRepo.findByIdWithDetails(sessionId);
    if (!session) {
      throw notFoundError(`Interview session ${sessionId} not found`);
    }
    assertCandidateOwnership(session.candidateId, requesterCandidateId);

    const evaluations = await this.evaluationRepo.findBySession(sessionId);
    const r1Attempts = session.questionAttempts.filter((a) => a.round === 1);
    const r2Attempts = session.questionAttempts.filter((a) => a.round === 2);
    const r1Score = evaluations
      .filter((e) => r1Attempts.some((a) => a.id === e.attemptId))
      .reduce((acc, e) => acc + e.score, 0);
    const r2Score = evaluations
      .filter((e) => r2Attempts.some((a) => a.id === e.attemptId))
      .reduce((acc, e) => acc + e.score, 0);
    const totalScore = Number((r1Score + r2Score).toFixed(2));
    const maxScore = 200;
    const misconceptionCount = evaluations.reduce(
      (acc, e) => acc + (e.misconceptions as string[]).length,
      0,
    );

    const domainScores: Record<string, number> = {};
    for (const attempt of session.questionAttempts) {
      const slug = attempt.question.module.slug;
      const ev = evaluations.find((e) => e.attemptId === attempt.id);
      domainScores[slug] = Number(((domainScores[slug] ?? 0) + (ev?.score ?? 0)).toFixed(2));
    }

    const recommendation = computeHiringRecommendation(
      totalScore,
      maxScore,
      misconceptionCount,
      r1Score,
    );
    const missing = [...new Set(evaluations.flatMap((e) => e.missingConcepts as string[]))];

    return this.evaluationRepo.upsertReport({
      sessionId,
      type: "FINAL",
      totalScore,
      maxScore,
      recommendation,
      summaryJson: {
        round1Score: Number(r1Score.toFixed(2)),
        round2Score: Number(r2Score.toFixed(2)),
        domainAssessments: domainScores,
        misconceptionCount,
        recommendedImprovementPlan: missing.slice(0, 10),
        hiringRecommendation: recommendation,
      },
      evaluatorModel: this.provider.modelName,
      promptVersion: EVALUATION_PROMPT_VERSION,
    });
  }
}
