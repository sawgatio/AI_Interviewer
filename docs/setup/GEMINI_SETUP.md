# Gemini Live & Evaluation Setup

This platform uses the official `@google/genai` SDK on `apps/api` for both:
1. **Live Voice (`GeminiLiveVoiceProvider`):** Mints short-lived, single-use ephemeral tokens via `ai.authTokens.create(...)` on `v1alpha`. The browser connects directly to `BidiGenerateContentConstrained?access_token=...` without ever seeing `GEMINI_API_KEY`.
2. **Technical Evaluation (`GeminiEvaluationProvider`):** Uses `ai.models.generateContent` with `responseMimeType: "application/json"` and strict Zod schema validation.

## Switching Between Mock Mode and Live Gemini Mode

- **Mock Mode (default, safe for CI/testing):**
  ```env
  MOCK_MODE=true
  VOICE_PROVIDER=mock
  EVALUATION_PROVIDER=mock
  ```
- **Live Gemini Mode (real voice + real LLM grading):**
  ```env
  MOCK_MODE=false
  VOICE_PROVIDER=gemini
  EVALUATION_PROVIDER=gemini
  GEMINI_API_KEY=<your-key-only-in-local-env>
  GEMINI_LIVE_MODEL=models/gemini-2.5-flash-native-audio-preview-09-2025
  GEMINI_EVAL_MODEL=gemini-2.5-flash
  ```

Verify which Live Audio model IDs are enabled in your Google AI Studio account and update `GEMINI_LIVE_MODEL` if needed. Never commit `apps/api/.env`.
