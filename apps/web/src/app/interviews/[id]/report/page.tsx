"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { apiClient, type ReportBundleResponse } from "@/lib/api-client";

export default function InterviewReportPage() {
  const params = useParams<{ id: string }>();
  const sessionId = params.id;

  const [bundle, setBundle] = useState<ReportBundleResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient
      .getReport(sessionId)
      .then(setBundle)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load report"));
  }, [sessionId]);

  return (
    <main>
      <div className="page-header">
        <div>
          <h1>Interview Assessment Report</h1>
          <p className="subtitle">
            {bundle ? `${bundle.mode} Mode · Status: ${bundle.status}` : "Loading report..."}
          </p>
        </div>
        <Link href="/" className="btn">
          Back to Dashboard
        </Link>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {bundle && bundle.mode === "REALISTIC" && !bundle.round1Available && (
        <div className="alert alert-info">
          Scores remain hidden in Realistic Interview Mode until Question 10 (Round 1 checkpoint)
          and Question 20 (Final hiring assessment).
        </div>
      )}

      {bundle && bundle.reports.length > 0 && (
        <div className="grid-2">
          {bundle.reports.map((report) => (
            <section key={report.id} className="card">
              <h2>
                {report.type === "ROUND_1" ? "Round 1 Assessment" : "Final Hiring Assessment"}
              </h2>
              <p className="stat-value">
                {report.totalScore} / {report.maxScore}
              </p>
              {report.recommendation && (
                <p>
                  Recommendation: <span className="badge badge-ok">{report.recommendation}</span>
                </p>
              )}
              <pre className="code-block">
                <code>{JSON.stringify(report.summary, null, 2)}</code>
              </pre>
            </section>
          ))}
        </div>
      )}

      {bundle && bundle.questionEvaluations.length > 0 && (
        <section className="card">
          <h2>Per-Question Evaluations</h2>
          {bundle.questionEvaluations.map((item) => (
            <div
              key={item.attemptId}
              style={{ borderTop: "1px solid #e2e8f0", paddingTop: "1rem", marginTop: "1rem" }}
            >
              <h3>
                Question {item.order} — Score: {item.evaluation.score} / 10
              </h3>
              <p className="subtitle">
                Conceptual: {item.evaluation.dimensions.conceptual}/2 · Depth:{" "}
                {item.evaluation.dimensions.technicalDepth}/2 · Practical:{" "}
                {item.evaluation.dimensions.practicalApplication}/2 · Reasoning:{" "}
                {item.evaluation.dimensions.problemSolving}/2 · Communication:{" "}
                {item.evaluation.dimensions.communication}/2
              </p>
              <p>
                <strong>Expectation:</strong> {item.evaluation.hiringExpectation}
              </p>
              {item.evaluation.correctPoints.length > 0 && (
                <p>
                  <strong>Correct:</strong> {item.evaluation.correctPoints.join("; ")}
                </p>
              )}
              {item.evaluation.missingConcepts.length > 0 && (
                <p>
                  <strong>Missing:</strong> {item.evaluation.missingConcepts.join("; ")}
                </p>
              )}
            </div>
          ))}
        </section>
      )}
    </main>
  );
}
