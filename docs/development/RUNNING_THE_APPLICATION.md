# Running the Application

1. Start PostgreSQL:
   ```bash
   pnpm db:up
   ```
2. Run API and Web together:
   ```bash
   pnpm dev
   ```
   - Backend API: `http://localhost:4000` (health check: `GET /api/v1/health`)
   - Frontend UI: `http://localhost:3000`
3. Flow in the browser:
   - Dashboard (`/`) -> **Start New Interview** (`/configure`)
   - Pre-interview Lobby (`/interviews/:id/lobby`) -> Mic & Voice Check -> **Start Interview**
   - Live Interview (`/interviews/:id`) -> Answer questions, pause/resume, complete Q1–Q20
   - Assessment Report (`/interviews/:id/report`) -> Round 1 (`/100`) & Final (`/200`) reports
