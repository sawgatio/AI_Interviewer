"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type {
  CandidateSessionSummaryDTO,
  CurrentQuestionResponseDTO,
  TranscriptEntryDTO,
} from "@ai-interviewer/contracts";
import { apiClient } from "@/lib/api-client";
import { BrowserVoiceClient, type VoiceConnectionState } from "@/lib/voice-client";

export default function LiveInterviewPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const sessionId = params.id;

  const [session, setSession] = useState<CandidateSessionSummaryDTO | null>(null);
  const [current, setCurrent] = useState<CurrentQuestionResponseDTO | null>(null);
  const [transcript, setTranscript] = useState<TranscriptEntryDTO[]>([]);
  const [answerDraft, setAnswerDraft] = useState("");
  const [connState, setConnState] = useState<VoiceConnectionState>("idle");
  const [connNote, setConnNote] = useState("");
  const [muted, setMuted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showEndConfirm, setShowEndConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const voiceClientRef = useRef<BrowserVoiceClient | null>(null);
  const activeVoiceSessionIdRef = useRef<string | null>(null);

  const refreshState = useCallback(async () => {
    const [s, q, t] = await Promise.all([
      apiClient.getInterview(sessionId),
      apiClient.getCurrentQuestion(sessionId),
      apiClient.getTranscript(sessionId),
    ]);
    setSession(s);
    setCurrent(q);
    setTranscript(t);
  }, [sessionId]);

  useEffect(() => {
    refreshState().catch((err) =>
      setError(err instanceof Error ? err.message : "Failed to load interview"),
    );
    return () => {
      voiceClientRef.current?.disconnect();
      if (activeVoiceSessionIdRef.current) {
        void apiClient.closeVoiceSession(activeVoiceSessionIdRef.current);
      }
    };
  }, [refreshState]);

  async function connectVoice() {
    setError(null);
    try {
      const voiceSession = await apiClient.createVoiceSession(sessionId);
      activeVoiceSessionIdRef.current = voiceSession.id;
      const promptBundle = await apiClient.getAgentPrompt(sessionId);
      const client = new BrowserVoiceClient({
        onStateChange: (state, msg) => {
          setConnState(state);
          if (msg) setConnNote(msg);
        },
      });
      voiceClientRef.current = client;
      await client.connect(voiceSession, promptBundle.systemInstruction);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not connect voice");
    }
  }

  function toggleMute() {
    const next = !muted;
    setMuted(next);
    voiceClientRef.current?.setMuted(next);
  }

  async function handleSubmitAnswer() {
    if (!answerDraft.trim()) return;
    setBusy(true);
    setError(null);
    try {
      await apiClient.submitAnswer(sessionId, {
        content: answerDraft.trim(),
        idempotencyKey: `ui-ans-${Date.now()}`,
      });
      setAnswerDraft("");
      await refreshState();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not record response");
    } finally {
      setBusy(false);
    }
  }

  async function handleCompleteQuestion() {
    setBusy(true);
    setError(null);
    try {
      const result = await apiClient.completeQuestion(sessionId, {
        ...(current?.question ? { questionOrder: current.question.order } : {}),
        idempotencyKey: `ui-done-${current?.question?.order ?? "cur"}-${Date.now()}`,
      });
      await refreshState();
      if (result.interviewCompleted) {
        router.push(`/interviews/${sessionId}/report`);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not advance to next question");
    } finally {
      setBusy(false);
    }
  }

  async function handlePauseResume() {
    setBusy(true);
    setError(null);
    try {
      if (session?.status === "PAUSED") {
        await apiClient.resumeInterview(sessionId);
      } else {
        await apiClient.pauseInterview(sessionId);
      }
      await refreshState();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pause/resume failed");
    } finally {
      setBusy(false);
    }
  }

  async function handleConfirmEnd() {
    setBusy(true);
    try {
      voiceClientRef.current?.disconnect();
      await apiClient.endInterview(sessionId);
      setShowEndConfirm(false);
      router.push(`/interviews/${sessionId}/report`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to end interview");
      setBusy(false);
    }
  }

  const completedCount = session?.completedQuestions ?? 0;
  const totalQuestions = session?.totalQuestions ?? 20;
  const progressPct = totalQuestions > 0 ? Math.round((completedCount / totalQuestions) * 100) : 0;

  return (
    <main>
      <div className="page-header">
        <div>
          <h1>
            Round {current?.currentRound ?? 1} · Question{" "}
            {current?.question ? `${current.question.order} / ${totalQuestions}` : "Complete"}
          </h1>
          <p className="subtitle">
            {session?.targetRole} ({session?.experienceLevel}) · {session?.mode} Mode
          </p>
        </div>
        <div className="row-actions">
          <span
            className={`badge ${
              connState === "connected" ? "badge-ok" : connState === "error" ? "badge-danger" : ""
            }`}
          >
            Voice: {connState}
            {connNote ? ` (${connNote})` : ""}
          </span>
          <span className="badge">{session?.status ?? "loading"}</span>
        </div>
      </div>

      <section className="card">
        <div className="row-actions" style={{ justifyContent: "space-between" }}>
          <span>
            Main progress: <strong>{completedCount}</strong> / {totalQuestions} completed
          </span>
          <span>{progressPct}%</span>
        </div>
        <div className="progress-track" aria-label="Interview progress">
          <div className="progress-fill" style={{ width: `${progressPct}%` }} />
        </div>
      </section>

      {error && <div className="alert alert-error">{error}</div>}

      <div className="live-layout">
        <div>
          <section className="card">
            <div className="row-actions" style={{ justifyContent: "space-between" }}>
              <h2>Active Question</h2>
              {current?.question && <span className="badge">{current.question.difficulty}</span>}
            </div>
            {current?.question ? (
              <>
                <p className="stat-label">{current.question.topic}</p>
                <p style={{ fontSize: "1.08rem", lineHeight: 1.55 }}>
                  {current.question.candidatePrompt}
                </p>
                {current.question.context && <p className="subtitle">{current.question.context}</p>}
                {current.question.codeSnippet && (
                  <pre className="code-block">
                    <code>{current.question.codeSnippet}</code>
                  </pre>
                )}
                <p className="subtitle">
                  Follow-ups on this question: {current.followUpCount} /{" "}
                  {current.maxFollowUpsPerQuestion}
                </p>
              </>
            ) : (
              <div>
                <p>All questions complete or session ended.</p>
                <Link href={`/interviews/${sessionId}/report`} className="btn btn-primary">
                  View Interview Report
                </Link>
              </div>
            )}
          </section>

          <section className="card">
            <h2>Call Controls</h2>
            <div className="row-actions">
              <button
                type="button"
                className="btn btn-primary"
                onClick={connectVoice}
                disabled={connState === "connected" || session?.status === "COMPLETED"}
              >
                {connState === "connected" ? "Voice Connected" : "Connect Voice"}
              </button>
              <button
                type="button"
                className="btn"
                onClick={toggleMute}
                disabled={connState !== "connected"}
              >
                {muted ? "Unmute Mic" : "Mute Mic"}
              </button>
              <button
                type="button"
                className="btn"
                onClick={handlePauseResume}
                disabled={
                  busy || session?.status === "COMPLETED" || session?.status === "ABANDONED"
                }
              >
                {session?.status === "PAUSED" ? "Resume Interview" : "Pause"}
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => setShowEndConfirm(true)}
                disabled={
                  busy || session?.status === "COMPLETED" || session?.status === "ABANDONED"
                }
              >
                End Interview
              </button>
            </div>
          </section>

          {current?.question && session?.status === "IN_PROGRESS" && (
            <section className="card">
              <h2>Record Answer (Text / Mock Fallback)</h2>
              <div className="field">
                <label htmlFor="answerDraft">Your Answer</label>
                <textarea
                  id="answerDraft"
                  value={answerDraft}
                  onChange={(e) => setAnswerDraft(e.target.value)}
                  placeholder="Type your response here when testing without live microphone transcription..."
                />
              </div>
              <div className="row-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleSubmitAnswer}
                  disabled={busy || !answerDraft.trim()}
                >
                  Submit Answer
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={handleCompleteQuestion}
                  disabled={busy}
                >
                  Complete Question &amp; Next
                </button>
              </div>
            </section>
          )}
        </div>

        <aside className="card">
          <h2>Live Transcript</h2>
          <div className="transcript-list">
            {transcript.length === 0 ? (
              <p className="subtitle">
                Transcript entries will appear here as the call progresses.
              </p>
            ) : (
              transcript.map((entry) => (
                <div key={entry.id} className="transcript-item">
                  <div className="transcript-speaker">
                    {entry.speaker} · {entry.kind}
                  </div>
                  <div>{entry.content}</div>
                </div>
              ))
            )}
          </div>
        </aside>
      </div>

      {showEndConfirm && (
        <div className="modal-backdrop" role="dialog" aria-modal="true" aria-label="End interview">
          <div className="modal-card">
            <h2>End Interview Permanently?</h2>
            <p className="subtitle">
              Ending now transitions the session to <code>ABANDONED</code>. Your transcript and any
              completed progress remain saved in history.
            </p>
            <div
              className="row-actions"
              style={{ marginTop: "1.25rem", justifyContent: "flex-end" }}
            >
              <button type="button" className="btn" onClick={() => setShowEndConfirm(false)}>
                Cancel
              </button>
              <button type="button" className="btn btn-danger" onClick={handleConfirmEnd}>
                Confirm End
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
