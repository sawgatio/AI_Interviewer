"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import type { ExperienceLevel, InterviewMode } from "@ai-interviewer/contracts";
import { apiClient, type PublicModuleItem } from "@/lib/api-client";

export default function ConfigureInterviewPage() {
  const router = useRouter();
  const [modules, setModules] = useState<PublicModuleItem[]>([]);
  const [selectedSlugs, setSelectedSlugs] = useState<string[]>([]);
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [targetRole, setTargetRole] = useState("Backend Engineer");
  const [experienceLevel, setExperienceLevel] = useState<ExperienceLevel>("MID");
  const [techStack, setTechStack] = useState("Node.js, TypeScript, Express, PostgreSQL, Redis");
  const [mode, setMode] = useState<InterviewMode>("REALISTIC");
  const [consent, setConsent] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    apiClient
      .listModules()
      .then((list) => {
        setModules(list);
        setSelectedSlugs(list.map((m) => m.slug));
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load modules"));
  }, []);

  function toggleModule(slug: string) {
    setSelectedSlugs((prev) =>
      prev.includes(slug) ? prev.filter((item) => item !== slug) : [...prev, slug],
    );
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (selectedSlugs.length === 0) {
      setError("Select at least one interview module.");
      return;
    }

    setSubmitting(true);
    try {
      const candidate = await apiClient.createCandidate({
        fullName: fullName.trim(),
        ...(email.trim() ? { email: email.trim() } : {}),
        targetRole: targetRole.trim(),
        experienceLevel,
        techStack: techStack
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      });

      const session = await apiClient.createInterview({
        candidateId: candidate.id,
        targetRole: targetRole.trim(),
        experienceLevel,
        mode,
        moduleSlugs: selectedSlugs,
        transcriptConsentGranted: consent,
      });

      router.push(`/interviews/${session.id}/lobby`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create interview session");
      setSubmitting(false);
    }
  }

  return (
    <main>
      <div className="page-header">
        <div>
          <h1>Configure Interview</h1>
          <p className="subtitle">
            Set candidate details, experience level, interview mode, and backend modules.
          </p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <form onSubmit={handleSubmit}>
        <section className="card">
          <h2>Candidate Profile</h2>
          <div className="grid-2">
            <div className="field">
              <label htmlFor="fullName">Full Name</label>
              <input
                id="fullName"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="e.g., Alex Rivera"
              />
            </div>
            <div className="field">
              <label htmlFor="email">Email (optional)</label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="alex@example.com"
              />
            </div>
            <div className="field">
              <label htmlFor="targetRole">Target Position</label>
              <input
                id="targetRole"
                required
                value={targetRole}
                onChange={(e) => setTargetRole(e.target.value)}
              />
            </div>
            <div className="field">
              <label htmlFor="experienceLevel">Experience Level</label>
              <select
                id="experienceLevel"
                value={experienceLevel}
                onChange={(e) => setExperienceLevel(e.target.value as ExperienceLevel)}
              >
                <option value="JUNIOR">Junior</option>
                <option value="MID">Mid-Level</option>
                <option value="SENIOR">Senior</option>
                <option value="STAFF">Staff</option>
              </select>
            </div>
          </div>
          <div className="field">
            <label htmlFor="techStack">Technology Stack (comma-separated)</label>
            <input
              id="techStack"
              value={techStack}
              onChange={(e) => setTechStack(e.target.value)}
            />
          </div>
        </section>

        <section className="card">
          <h2>Interview Mode</h2>
          <div className="grid-2">
            <label className="module-option">
              <input
                type="radio"
                name="mode"
                checked={mode === "REALISTIC"}
                onChange={() => setMode("REALISTIC")}
              />
              <div>
                <strong>Realistic Interview Mode</strong>
                <p className="subtitle">
                  Scores remain hidden during the interview. Round 1 summary appears after Q10;
                  final hiring report after Q20.
                </p>
              </div>
            </label>
            <label className="module-option">
              <input
                type="radio"
                name="mode"
                checked={mode === "PRACTICE"}
                onChange={() => setMode("PRACTICE")}
              />
              <div>
                <strong>Practice Mode</strong>
                <p className="subtitle">
                  Shows question-level feedback, weaknesses, and improvement suggestions after each
                  completed question.
                </p>
              </div>
            </label>
          </div>
        </section>

        <section className="card">
          <h2>Backend Modules ({selectedSlugs.length} selected)</h2>
          <div className="grid-2">
            {modules.map((mod) => (
              <label key={mod.slug} className="module-option">
                <input
                  type="checkbox"
                  checked={selectedSlugs.includes(mod.slug)}
                  onChange={() => toggleModule(mod.slug)}
                />
                <div>
                  <strong>{mod.title}</strong>
                  <p className="subtitle">
                    {mod.description} ({mod.questionCount} Qs · R1: {mod.round1Count}, R2:{" "}
                    {mod.round2Count})
                  </p>
                </div>
              </label>
            ))}
          </div>
        </section>

        <section className="card">
          <label className="module-option">
            <input
              type="checkbox"
              checked={consent}
              onChange={(e) => setConsent(e.target.checked)}
            />
            <div>
              <strong>Transcript Retention Consent</strong>
              <p className="subtitle">
                Allow storing structured text transcripts for evaluation and interview history. Raw
                audio is not retained by default.
              </p>
            </div>
          </label>
        </section>

        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? "Creating Session..." : "Proceed to Lobby"}
        </button>
      </form>
    </main>
  );
}
