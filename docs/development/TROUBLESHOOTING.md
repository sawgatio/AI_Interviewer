# Troubleshooting

## Port `5432` already in use
`docker-compose.yml` defaults to host port **`5433`** mapped to container `5432`. Ensure `DATABASE_URL` in `apps/api/.env` uses `localhost:5433`.

## `pnpm` ignored build scripts
If adding packages with native/postinstall steps under `pnpm@12`, approve only required packages with `pnpm approve-builds <pkg>`.

## Microphone permission unavailable
Browser `navigator.mediaDevices.getUserMedia` requires `http://localhost` (development) or **HTTPS** (deployed environments).

## Live Gemini voice connection fails
- Confirm `MOCK_MODE=false` and `VOICE_PROVIDER=gemini` in `apps/api/.env`.
- Confirm `GEMINI_API_KEY` is valid and the configured `GEMINI_LIVE_MODEL` is enabled in your Google AI Studio account.
- Check API logs (secrets and ephemeral tokens are redacted automatically).
