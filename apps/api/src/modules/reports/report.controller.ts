import type { Request, RequestHandler } from "express";
import type { ReportService } from "./report.service.js";

function readRequesterCandidateId(req: Request): string | undefined {
  const header = req.headers["x-candidate-id"];
  return typeof header === "string" && header.trim().length > 0 ? header.trim() : undefined;
}

export function createReportController(service: ReportService): {
  getReport: RequestHandler;
  getTranscript: RequestHandler;
} {
  const getReport: RequestHandler = async (req, res) => {
    const report = await service.getReport(req.params.id as string, readRequesterCandidateId(req));
    res.status(200).json({ data: report });
  };

  const getTranscript: RequestHandler = async (req, res) => {
    const transcript = await service.getTranscript(
      req.params.id as string,
      readRequesterCandidateId(req),
    );
    res.status(200).json({ data: transcript });
  };

  return { getReport, getTranscript };
}
