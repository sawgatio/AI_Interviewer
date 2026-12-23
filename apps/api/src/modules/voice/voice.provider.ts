import { randomUUID } from "node:crypto";
import { GoogleGenAI, Modality } from "@google/genai";
import type { AppEnv } from "../../config/env.js";
import { AppError } from "../../shared/errors.js";

export interface ProvisionedVoiceSession {
  provider: "mock" | "gemini";
  externalSessionId: string;
  transport: "mock" | "websocket";
  ephemeralToken?: string;
  wsEndpoint?: string;
  model?: string;
  voiceName?: string;
  expiresAt?: string;
}

export interface VoiceProvider {
  readonly name: "mock" | "gemini";
  provisionSession(params: {
    interviewSessionId: string;
    systemInstruction?: string;
  }): Promise<ProvisionedVoiceSession>;
}

export class MockVoiceProvider implements VoiceProvider {
  public readonly name = "mock" as const;

  async provisionSession(): Promise<ProvisionedVoiceSession> {
    return {
      provider: "mock",
      externalSessionId: `mock-voice-${randomUUID()}`,
      transport: "mock",
      model: "mock-interviewer-voice-v1",
      voiceName: "MockInterviewer",
      expiresAt: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
    };
  }
}

export interface GeminiTokenMintResult {
  token: string;
  expireTime: string;
}

export type GeminiTokenMinter = (params: {
  model: string;
  expireTime: string;
  newSessionExpireTime: string;
}) => Promise<GeminiTokenMintResult>;

export class GeminiLiveVoiceProvider implements VoiceProvider {
  public readonly name = "gemini" as const;
  private readonly model: string;
  private readonly voiceName: string;
  private readonly mintToken: GeminiTokenMinter;

  constructor(
    env: Pick<AppEnv, "GEMINI_API_KEY" | "GEMINI_LIVE_MODEL" | "GEMINI_VOICE_NAME">,
    customMinter?: GeminiTokenMinter,
  ) {
    this.model = env.GEMINI_LIVE_MODEL;
    this.voiceName = env.GEMINI_VOICE_NAME;

    if (customMinter) {
      this.mintToken = customMinter;
      return;
    }

    if (!env.GEMINI_API_KEY || env.GEMINI_API_KEY.trim().length === 0) {
      throw new AppError(
        503,
        "VOICE_PROVIDER_UNCONFIGURED",
        "GEMINI_API_KEY is required when VOICE_PROVIDER=gemini and MOCK_MODE=false",
      );
    }

    const ai = new GoogleGenAI({
      apiKey: env.GEMINI_API_KEY,
      httpOptions: { apiVersion: "v1alpha" },
    });

    this.mintToken = async ({ model, expireTime, newSessionExpireTime }) => {
      const response = await ai.authTokens.create({
        config: {
          uses: 1,
          expireTime,
          newSessionExpireTime,
          liveConnectConstraints: {
            model,
            config: {
              responseModalities: [Modality.AUDIO],
            },
          },
        },
      });
      if (!response.name) {
        throw new AppError(
          502,
          "VOICE_TOKEN_MINT_FAILED",
          "Gemini authTokens.create did not return a token name",
        );
      }
      return {
        token: response.name,
        expireTime: response.expireTime ?? expireTime,
      };
    };
  }

  async provisionSession(): Promise<ProvisionedVoiceSession> {
    const expireTime = new Date(Date.now() + 30 * 60 * 1000).toISOString();
    const newSessionExpireTime = new Date(Date.now() + 60 * 1000).toISOString();

    const minted = await this.mintToken({
      model: this.model,
      expireTime,
      newSessionExpireTime,
    });

    const wsEndpoint = `wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1alpha.GenerativeService.BidiGenerateContentConstrained?access_token=${encodeURIComponent(minted.token)}`;

    return {
      provider: "gemini",
      externalSessionId: `gemini-live-${randomUUID()}`,
      transport: "websocket",
      ephemeralToken: minted.token,
      wsEndpoint,
      model: this.model,
      voiceName: this.voiceName,
      expiresAt: minted.expireTime,
    };
  }
}

export function createVoiceProvider(
  env: Pick<
    AppEnv,
    "MOCK_MODE" | "VOICE_PROVIDER" | "GEMINI_API_KEY" | "GEMINI_LIVE_MODEL" | "GEMINI_VOICE_NAME"
  >,
): VoiceProvider {
  if (env.MOCK_MODE || env.VOICE_PROVIDER === "mock") {
    return new MockVoiceProvider();
  }
  if (env.VOICE_PROVIDER === "gemini") {
    return new GeminiLiveVoiceProvider(env);
  }
  throw new AppError(
    501,
    "VOICE_PROVIDER_NOT_IMPLEMENTED",
    `Voice provider '${env.VOICE_PROVIDER}' is not configured in this build. Use 'gemini' or 'mock'.`,
  );
}
