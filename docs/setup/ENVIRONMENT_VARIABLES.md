# Environment Variables

## Backend (`apps/api/.env`)

| Variable | Default | Required | Purpose |
|---|---|---|---|
| `NODE_ENV` | `development` | No | `development` / `test` / `production` |
| `PORT` | `4000` | No | Express API listen port |
| `LOG_LEVEL` | `info` | No | Pino log level |
| `CORS_ORIGIN` | `http://localhost:3000` | No | Comma-separated allowed browser origins |
| `MOCK_MODE` | `true` | No | When `true`, forces mock voice & evaluation providers (no API calls/keys needed) |
| `DATABASE_URL` | — | Yes (for persistence) | PostgreSQL URL (`localhost:5433` for Docker Compose default) |
| `VOICE_PROVIDER` | `mock` | No | `mock` \| `gemini` \| `openai` |
| `EVALUATION_PROVIDER` | `mock` | No | `mock` \| `gemini` \| `openai` |
| `GEMINI_API_KEY` | — | When live Gemini enabled | Server-only master key; **never** expose to frontend |
| `GEMINI_LIVE_MODEL` | `models/gemini-2.5-flash-native-audio-preview-09-2025` | No | Live bidirectional audio model ID |
| `GEMINI_EVAL_MODEL` | `gemini-2.5-flash` | No | Structured JSON evaluation model ID |
| `GEMINI_VOICE_NAME` | `Puck` | No | Prebuilt voice name |
| `MAX_INTERVIEW_DURATION_MINUTES` | `60` | No | Operational session duration cap |
| `RATE_LIMIT_MAX_REQUESTS` | `120` | No | Per-IP requests per minute under `/api/v1` |

## Frontend (`apps/web/.env.local`)

| Variable | Default | Purpose |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | `http://localhost:4000` | Public API URL only — **never** store secrets here |
