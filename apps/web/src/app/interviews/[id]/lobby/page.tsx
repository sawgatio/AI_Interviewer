"use client";

import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import type { CandidateSessionSummaryDTO } from "@ai-interviewer/contracts";
import { apiClient } from "@/lib/api-client";

export default function LobbyPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const sessionId = params.id;

  const [session, setSession] = useState<CandidateSessionSummaryDTO | null>(null);
  const [micStatus, setMicStatus] = useState<"untested" | "granted" | "denied">("untested");
  const [voiceCheck, setVoiceCheck] = useState<"idle" | "ok" | "error">("idle");
  const [voiceLabel, setVoiceLabel] = useState("");
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient
      .getInterview(sessionId)
      .then(setSession)
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load lobby"));
  }, [sessionId]);

  async function testMicrophone() {
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      setMicStatus("granted");
    } catch (err) {
      setMicStatus("denied");
      setError(
        err instanceof Error
          ? `Microphone check failed: ${err.message}`
          : "Microphone permission denied",
      );
    }
  }

  async function testConnection() {
    setError(null);
    try {
      const vs = await apiClient.createVoiceSession(sessionId);
      setVoiceLabel(vs.mockMode ? "Mock Voice Ready" : `Live (${vs.provider})`);
      await apiClient.closeVoiceSession(vs.id);
      setVoiceCheck("ok");
    } catch (err) {
      setVoiceCheck("error");
      setError(err instanceof Error ? err.message : "Voice session check failed");
    }
  }

  async function handleStart() {
    setStarting(true);
    setError(null);
    try {
      await apiClient.startInterview(sessionId);
      router.push(`/interviews/${sessionId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start interview");
      setStarting(false);
    }
  }

  return (
    <main>
      <div className="page-header">
        <div>
          <h1>Pre-Interview Lobby</h1>
          <p className="subtitle">Verify your microphone and voice connection before beginning.</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {session && (
        <section className="card">
          <h2>Interview Configuration</h2>
          <p>
            <strong>Role:</strong> {session.targetRole} ({session.experienceLevel})
          </p>
          <p>
            <strong>Mode:</strong> <span className="badge">{session.mode}</span>
          </p>
          <p>
            <strong>Questions:</strong> {session.totalQuestions} questions across 2 rounds
          </p>
          <p>
            <strong>Modules:</strong> {session.selectedModules.map((m) => m.title).join(", ")}
          </p>
        </section>
      )}

      <div className="grid-2">
        <section className="card">
          <h2>Microphone Check</h2>
          <p className="subtitle">
            Status:{" "}
            <span
              className={`badge ${
                micStatus === "granted" ? "badge-ok" : micStatus === "denied" ? "badge-danger" : ""
              }`}
            >
              {micStatus}
            </span>
          </p>
          <button type="button" className="btn" onClick={testMicrophone}>
            Test Microphone
          </button>
        </section>

        <section className="card">
          <h2>Voice Connection Check</h2>
          <p className="subtitle">
            Status:{" "}
            <span
              className={`badge ${
                voiceCheck === "ok" ? "badge-ok" : voiceCheck === "error" ? "badge-danger" : ""
              }`}
            >
              {voiceCheck === "ok" ? voiceLabel : voiceCheck}
            </span>
          </p>
          <button type="button" className="btn" onClick={testConnection}>
            Test Voice Endpoint
          </button>
        </section>
      </div>

      <section className="card">
        <button
          type="button"
          className="btn btn-primary"
          onClick={handleStart}
          disabled={starting || !session}
        >
          {starting ? "Starting..." : "Start Interview"}
        </button>
      </section>
    </main>
  );
}
