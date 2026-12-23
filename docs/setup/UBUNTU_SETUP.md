# Ubuntu Setup Guide

## Prerequisites

Verified environment versions:
- **Node.js:** `v22.x` LTS (`>=22.0.0`)
- **pnpm:** `12.x`
- **Docker Engine + Docker Compose v2/v5**
- **Git:** `2.x`

## Filesystem Note (`ntfs3`)

This workspace resides on an `ntfs3` mount (`/run/media/sawgat/4A369BB7369BA28D`).
- Always use **named Docker volumes** for PostgreSQL `PGDATA` (already configured in `docker-compose.yml`).
- Never bind-mount PostgreSQL data directories onto NTFS partitions.

## Bootstrap

```bash
pnpm install
pnpm db:up
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env.local
DATABASE_URL="postgresql://interviewer:interviewer_dev_password@localhost:5433/ai_interviewer?schema=public" pnpm --filter @ai-interviewer/api exec prisma migrate deploy
DATABASE_URL="postgresql://interviewer:interviewer_dev_password@localhost:5433/ai_interviewer?schema=public" pnpm db:seed
```
