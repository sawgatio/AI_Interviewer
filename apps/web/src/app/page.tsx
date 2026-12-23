export default function HomePage() {
  const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL ?? "http://localhost:4000";

  return (
    <main>
      <h1>AI Backend Engineering Interviewer</h1>
      <p>
        Workspace scaffold is active. Full interview configuration, lobby, live voice interface, and
        assessment reports are implemented in later phases.
      </p>
      <section className="card">
        <h2>Environment</h2>
        <p>
          API base URL: <code>{apiBaseUrl}</code>
        </p>
        <p>
          Mode: <code>mock-ready</code> (no private API keys exposed to the browser)
        </p>
      </section>
    </main>
  );
}
