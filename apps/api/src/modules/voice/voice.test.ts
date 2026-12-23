import { describe, expect, it } from "vitest";
import { GeminiLiveVoiceProvider, MockVoiceProvider } from "./voice.provider.js";

describe("voice providers", () => {
  it("provisions mock voice session without any external API keys", async () => {
    const provider = new MockVoiceProvider();
    const session = await provider.provisionSession();
    expect(session.provider).toBe("mock");
    expect(session.transport).toBe("mock");
    expect(session.externalSessionId).toMatch(/^mock-voice-/);
    expect(session.ephemeralToken).toBeUndefined();
  });

  it("mints constrained ephemeral token for Gemini Live without exposing GEMINI_API_KEY", async () => {
    const permanentSecret = "SUPER_SECRET_GEMINI_KEY_NEVER_EXPOSE";
    const provider = new GeminiLiveVoiceProvider(
      {
        GEMINI_API_KEY: permanentSecret,
        GEMINI_LIVE_MODEL: "models/gemini-2.5-flash-native-audio-preview-09-2025",
        GEMINI_VOICE_NAME: "Puck",
      },
      async ({ expireTime }) => ({
        token: "auth_tokens/ephemeral-test-token-123",
        expireTime,
      }),
    );

    const session = await provider.provisionSession();
    expect(session.provider).toBe("gemini");
    expect(session.transport).toBe("websocket");
    expect(session.ephemeralToken).toBe("auth_tokens/ephemeral-test-token-123");
    expect(session.wsEndpoint).toContain("BidiGenerateContentConstrained");
    expect(session.wsEndpoint).toContain("access_token=");
    expect(JSON.stringify(session)).not.toContain(permanentSecret);
  });

  it("rejects missing GEMINI_API_KEY when no custom minter is injected", () => {
    expect(
      () =>
        new GeminiLiveVoiceProvider({
          GEMINI_API_KEY: "",
          GEMINI_LIVE_MODEL: "models/gemini-2.5-flash-native-audio-preview-09-2025",
          GEMINI_VOICE_NAME: "Puck",
        }),
    ).toThrow(/GEMINI_API_KEY/);
  });
});
