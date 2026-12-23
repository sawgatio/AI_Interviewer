export type VoiceConnectionState = "idle" | "connecting" | "connected" | "error" | "disconnected";

export interface VoiceSessionPayload {
  id: string;
  provider: "mock" | "gemini";
  transport: "mock" | "websocket";
  mockMode: boolean;
  wsEndpoint?: string;
  model?: string;
  voiceName?: string;
}

export interface VoiceClientCallbacks {
  onStateChange: (state: VoiceConnectionState, message?: string) => void;
  onTranscriptText?: (text: string) => void;
}

/**
 * Browser-safe voice connection manager.
 * Supports Mock Mode (no mic/network required) and Gemini Live API constrained WebSocket
 * using short-lived backend-minted ephemeral tokens. Never holds a permanent API key.
 */
export class BrowserVoiceClient {
  private ws: WebSocket | null = null;
  private micStream: MediaStream | null = null;
  private audioCtx: AudioContext | null = null;
  private processor: ScriptProcessorNode | null = null;
  private muted = false;

  constructor(private readonly callbacks: VoiceClientCallbacks) {}

  async requestMicrophonePermission(): Promise<MediaStream> {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      throw new Error(
        "Microphone API is unavailable in this browser context (requires HTTPS or localhost).",
      );
    }
    return navigator.mediaDevices.getUserMedia({ audio: true });
  }

  async connect(session: VoiceSessionPayload, systemInstruction: string): Promise<void> {
    this.callbacks.onStateChange("connecting");

    if (session.mockMode || session.transport === "mock") {
      this.callbacks.onStateChange("connected", "Connected in Mock Voice Mode");
      return;
    }

    if (!session.wsEndpoint || !session.model) {
      this.callbacks.onStateChange("error", "Missing ephemeral voice session endpoint");
      return;
    }

    try {
      this.micStream = await this.requestMicrophonePermission();
      const ws = new WebSocket(session.wsEndpoint);
      this.ws = ws;

      ws.onopen = () => {
        ws.send(
          JSON.stringify({
            setup: {
              model: session.model,
              generationConfig: {
                responseModalities: ["AUDIO"],
                speechConfig: session.voiceName
                  ? { voiceConfig: { prebuiltVoiceConfig: { voiceName: session.voiceName } } }
                  : undefined,
              },
              systemInstruction: {
                parts: [{ text: systemInstruction }],
              },
            },
          }),
        );
        this.startMicStreaming();
        this.callbacks.onStateChange("connected", "Connected to Gemini Live Voice");
      };

      ws.onmessage = (event) => {
        void this.handleServerMessage(event.data);
      };

      ws.onerror = () => {
        this.callbacks.onStateChange("error", "Voice WebSocket connection error");
      };

      ws.onclose = () => {
        this.cleanupMedia();
        this.callbacks.onStateChange("disconnected");
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to initialize voice connection";
      this.callbacks.onStateChange("error", msg);
      this.cleanupMedia();
    }
  }

  setMuted(nextMuted: boolean): void {
    this.muted = nextMuted;
    if (this.micStream) {
      for (const track of this.micStream.getAudioTracks()) {
        track.enabled = !nextMuted;
      }
    }
  }

  isMuted(): boolean {
    return this.muted;
  }

  disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.cleanupMedia();
    this.callbacks.onStateChange("disconnected");
  }

  private startMicStreaming(): void {
    if (!this.micStream || !this.ws) return;
    const AudioCtx = window.AudioContext;
    if (!AudioCtx) return;
    this.audioCtx = new AudioCtx({ sampleRate: 16000 });
    const source = this.audioCtx.createMediaStreamSource(this.micStream);
    this.processor = this.audioCtx.createScriptProcessor(4096, 1, 1);
    this.processor.onaudioprocess = (event) => {
      if (this.muted || !this.ws || this.ws.readyState !== WebSocket.OPEN) return;
      const input = event.inputBuffer.getChannelData(0);
      const pcm = new Int16Array(input.length);
      for (let i = 0; i < input.length; i++) {
        const sample = Math.max(-1, Math.min(1, input[i] ?? 0));
        pcm[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
      }
      const bytes = new Uint8Array(pcm.buffer);
      let binary = "";
      for (let i = 0; i < bytes.byteLength; i++) {
        binary += String.fromCharCode(bytes[i] ?? 0);
      }
      this.ws.send(
        JSON.stringify({
          realtimeInput: {
            mediaChunks: [
              {
                mimeType: "audio/pcm;rate=16000",
                data: btoa(binary),
              },
            ],
          },
        }),
      );
    };
    source.connect(this.processor);
    this.processor.connect(this.audioCtx.destination);
  }

  private async handleServerMessage(data: unknown): Promise<void> {
    const rawText = typeof data === "string" ? data : data instanceof Blob ? await data.text() : "";
    if (!rawText) return;
    try {
      const parsed = JSON.parse(rawText) as {
        serverContent?: {
          modelTurn?: {
            parts?: Array<{ text?: string; inlineData?: { mimeType?: string; data?: string } }>;
          };
        };
      };
      const parts = parsed.serverContent?.modelTurn?.parts ?? [];
      for (const part of parts) {
        if (part.text && this.callbacks.onTranscriptText) {
          this.callbacks.onTranscriptText(part.text);
        }
        if (part.inlineData?.data && part.inlineData.mimeType?.startsWith("audio/pcm")) {
          this.playPcmChunk(part.inlineData.data);
        }
      }
    } catch {
      // Ignore non-JSON keepalive frames safely.
    }
  }

  private playPcmChunk(base64: string): void {
    if (!this.audioCtx) return;
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const pcm = new Int16Array(bytes.buffer);
    const buffer = this.audioCtx.createBuffer(1, pcm.length, 24000);
    const channel = buffer.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) {
      channel[i] = (pcm[i] ?? 0) / 0x8000;
    }
    const src = this.audioCtx.createBufferSource();
    src.buffer = buffer;
    src.connect(this.audioCtx.destination);
    src.start();
  }

  private cleanupMedia(): void {
    if (this.processor) {
      this.processor.disconnect();
      this.processor = null;
    }
    if (this.audioCtx) {
      void this.audioCtx.close();
      this.audioCtx = null;
    }
    if (this.micStream) {
      for (const track of this.micStream.getTracks()) {
        track.stop();
      }
      this.micStream = null;
    }
  }
}
