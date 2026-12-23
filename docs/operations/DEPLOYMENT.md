# Deployment Readiness Guide

No automated deployment is performed in this repository. Before deploying beyond localhost:

1. **HTTPS is mandatory** for browser microphone capture (`getUserMedia`) and secure WebSocket (`wss://`) operation.
2. **Reverse proxy:** Terminate TLS at Nginx/Caddy/Cloud LB, restrict `CORS_ORIGIN` to the exact frontend origin, and enforce request body limits matching Express (`256kb`).
3. **Database:** Run managed PostgreSQL (or persistent named volume), apply migrations via `prisma migrate deploy`, and schedule automated `pg_dump` backups.
4. **Secrets:** Inject `GEMINI_API_KEY` and `DATABASE_URL` strictly into the backend runtime environment; never inject into `apps/web`.
5. **Production build:**
   ```bash
   pnpm build
   pnpm --filter @ai-interviewer/api run start
   pnpm --filter @ai-interviewer/web run start
   ```
6. **Health checks:** Configure readiness/liveness probes against `GET /api/v1/health` (returns `200` when DB connected, `503` when degraded).
