# Database Setup

## Docker Compose PostgreSQL

`docker-compose.yml` runs `postgres:16-alpine` using named volume `postgres_data` and host port **`5433`** (avoiding conflicts with any local PostgreSQL listening on `5432`).

```bash
pnpm db:up          # start container
docker compose ps   # verify healthy status
pnpm db:down        # stop container (preserves named volume)
```

## Migrations & Seeding

```bash
pnpm --filter @ai-interviewer/api exec prisma migrate deploy
pnpm db:seed
```

Seeding is idempotent (`upsert` by module slug and question external key) and loads 8 modules and 20 questions.

## Backup & Restore

```bash
docker exec ai-interviewer-postgres pg_dump -U interviewer ai_interviewer > backup.sql
docker exec -i ai-interviewer-postgres psql -U interviewer ai_interviewer < backup.sql
```
