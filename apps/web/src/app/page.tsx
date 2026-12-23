"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { apiClient, type InterviewListItem } from "@/lib/api-client";

export default function DashboardPage() {
  const [interviews, setInterviews] = useState<InterviewListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient
      .listInterviews()
      .then(setInterviews)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load interviews"))
      .finally(() => setLoading(false));
  }, []);

  const completed = interviews.filter((i) => i.status === "COMPLETED").length;
  const active = interviews.filter(
    (i) => i.status === "IN_PROGRESS" || i.status === "PAUSED",
  ).length;

  return (
    <main>
      <div className="page-header">
        <div>
          <h1>Backend Interview Dashboard</h1>
          <p className="subtitle">
            Conduct structured 20-question technical interviews with persistent state and separate
            evaluation.
          </p>
        </div>
        <Link href="/configure" className="btn btn-primary">
          Start New Interview
        </Link>
      </div>

      {error && <div className="alert alert-error">Backend unreachable: {error}</div>}

      <div className="grid-3">
        <section className="card">
          <p className="stat-label">Total Interviews</p>
          <p className="stat-value">{interviews.length}</p>
        </section>
        <section className="card">
          <p className="stat-label">Completed</p>
          <p className="stat-value">{completed}</p>
        </section>
        <section className="card">
          <p className="stat-label">In Progress / Paused</p>
          <p className="stat-value">{active}</p>
        </section>
      </div>

      <section className="card">
        <h2>Interview History</h2>
        {loading ? (
          <p className="subtitle">Loading interview history...</p>
        ) : interviews.length === 0 ? (
          <p className="subtitle">
            No interviews recorded yet. Start your first interview to see progress and reports here.
          </p>
        ) : (
          <table className="table">
            <thead>
              <tr>
                <th>Target Role</th>
                <th>Level</th>
                <th>Mode</th>
                <th>Status</th>
                <th>Progress</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {interviews.map((item) => (
                <tr key={item.id}>
                  <td>{item.targetRole}</td>
                  <td>{item.experienceLevel}</td>
                  <td>
                    <span className="badge">{item.mode}</span>
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        item.status === "COMPLETED"
                          ? "badge-ok"
                          : item.status === "IN_PROGRESS"
                            ? "badge-warn"
                            : ""
                      }`}
                    >
                      {item.status}
                    </span>
                  </td>
                  <td>
                    R{item.currentRound} · {item.currentOrder ? `Q${item.currentOrder}` : "Done"}
                  </td>
                  <td>
                    <div className="row-actions">
                      {item.status === "READY" && (
                        <Link href={`/interviews/${item.id}/lobby`} className="btn">
                          Open Lobby
                        </Link>
                      )}
                      {(item.status === "IN_PROGRESS" || item.status === "PAUSED") && (
                        <Link href={`/interviews/${item.id}`} className="btn btn-primary">
                          Resume
                        </Link>
                      )}
                      <Link href={`/interviews/${item.id}/report`} className="btn">
                        Report
                      </Link>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </main>
  );
}
