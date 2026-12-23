import type {
  InterviewReportDTO,
  PublicEvaluationSummary,
  TranscriptEntryDTO,
} from "@ai-interviewer/contracts";
import type {
  EvaluationRepository,
  InterviewSessionRepository,
  TranscriptRepository,
} from "../../database/repositories/index.js";
import { assertCandidateOwnership } from "../../shared/engine-errors.js";
import { notFoundError } from "../../shared/errors.js";
import { toInterviewReportDTO, toTranscriptEntryDTO } from "../interviews/interview.mapper.js";

export interface ReportBundleDTO {
  sessionId: string;
  mode: "REALISTIC" | "PRACTICE";
  status: string;
  round1Available: boolean;
  finalAvailable: boolean;
  reports: InterviewReportDTO[];
  questionEvaluations: Array<{
    attemptId: string;
    order: number;
    evaluation: PublicEvaluationSummary;
  }>;
}

export class ReportService {
  constructor(
    private readonly sessionRepo: InterviewSessionRepository,
    private readonly transcriptRepo: TranscriptRepository,
    private readonly evaluationRepo: EvaluationRepository,
  ) {}

  async getTranscript(
    sessionId: string,
    requesterCandidateId?: string,
  ): Promise<TranscriptEntryDTO[]> {
    const session = await this.sessionRepo.findByIdWithDetails(sessionId);
    if (!session) {
      throw notFoundError(`Interview session ${sessionId} not found`);
    }
    assertCandidateOwnership(session.candidateId, requesterCandidateId);

    const entries = await this.transcriptRepo.listBySession(sessionId);
    return entries.map(toTranscriptEntryDTO);
  }

  async getReport(sessionId: string, requesterCandidateId?: string): Promise<ReportBundleDTO> {
    const session = await this.sessionRepo.findByIdWithDetails(sessionId);
    if (!session) {
      throw notFoundError(`Interview session ${sessionId} not found`);
    }
    assertCandidateOwnership(session.candidateId, requesterCandidateId);

    const [reports, evaluations] = await Promise.all([
      this.evaluationRepo.findReportsBySession(sessionId),
      this.evaluationRepo.findBySession(sessionId),
    ]);

    const round1Available = session.round1CompletedAt !== null || session.status === "COMPLETED";
    const finalAvailable = session.status === "COMPLETED";

    // In Realistic Mode, hide per-question scores/feedback until checkpoint boundaries allow them.
    const visibleEvaluations =
      session.mode === "PRACTICE"
        ? evaluations
        : evaluations.filter((ev) => {
            const attempt = session.questionAttempts.find((a) => a.id === ev.attemptId);
            if (!attempt) return false;
            return attempt.round === 1 ? round1Available : finalAvailable;
          });

    const visibleReports = reports.filter((r) =>
      r.type === "ROUND_1" ? round1Available : finalAvailable,
    );

    return {
      sessionId: session.id,
      mode: session.mode,
      status: session.status,
      round1Available,
      finalAvailable,
      reports: visibleReports.map(toInterviewReportDTO),
      questionEvaluations: visibleEvaluations.map((ev) => {
        const attempt = session.questionAttempts.find((a) => a.id === ev.attemptId);
        return {
          attemptId: ev.attemptId,
          order: attempt?.order ?? 0,
          evaluation: {
            score: ev.score,
            dimensions: {
              conceptual: ev.conceptualScore,
              technicalDepth: ev.technicalDepthScore,
              practicalApplication: ev.practicalApplicationScore,
              problemSolving: ev.problemSolvingScore,
              communication: ev.communicationScore,
            },
            correctPoints: ev.correctPoints as string[],
            incorrectPoints: ev.incorrectPoints as string[],
            missingConcepts: ev.missingConcepts as string[],
            evidence: ev.evidence as string[],
            misconceptions: ev.misconceptions as string[],
            hiringExpectation: ev.hiringExpectation,
            confidence: ev.confidence,
          },
        };
      }),
    };
  }
}
