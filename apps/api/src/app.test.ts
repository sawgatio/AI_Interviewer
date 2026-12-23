import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import { loadEnv } from "./config/env.js";

describe("API scaffold", () => {
  const env = loadEnv({
    NODE_ENV: "test",
    PORT: "4000",
    LOG_LEVEL: "silent",
    CORS_ORIGIN: "http://localhost:3000",
    MOCK_MODE: "true",
    VOICE_PROVIDER: "mock",
    EVALUATION_PROVIDER: "mock",
  });
  const app = createApp({ env });

  it("responds with health status without requiring API keys", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      status: "ok",
      service: "ai-interviewer-api",
      mockMode: true,
    });
  });

  it("returns structured 404 errors for unknown routes", async () => {
    const res = await request(app).get("/api/v1/does-not-exist");
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("NOT_FOUND");
    expect(res.body.error.requestId).toBeTruthy();
  });
});
