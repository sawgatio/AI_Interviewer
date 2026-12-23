# Privacy Model

- **Microphone consent:** Audio capture starts only after explicit browser microphone permission in the Lobby or Live screen.
- **No raw audio retention:** Audio is streamed live for speech interaction and is **not** recorded or stored by default.
- **Transcript consent:** Sessions track explicit `transcriptConsentGranted` status during configuration.
- **External AI data transfer:** When live Gemini mode is enabled (`MOCK_MODE=false`), live audio streams directly to Google Gemini Live API via constrained WebSocket, and candidate answer transcripts (plus question rubrics) are sent server-side to Gemini for grading. In `MOCK_MODE=true`, zero data leaves localhost.
- **Right to delete:** `DELETE /api/v1/interviews/:id` permanently deletes the interview session and cascades to all linked transcripts, evaluations, reports, and voice session records.
