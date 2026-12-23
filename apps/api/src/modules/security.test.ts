import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { createApp } from "../app.js";
import { loadEnv } from "../config/env.js";
import { createRateLimiter } from "../middleware/rate-limit.js";

describe("security and privacy controls", () => {
  it("sets Helmet security headers and hides x-powered-by", async () => {
    const env = loadEnv({ NODE_ENV: "test", LOG_LEVEL: "silent", MOCK_MODE: "true" });
    const app = createApp({ env });
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.headers["x-powered-by"]).toBeUndefined();
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
  });

  it("enforces request-size limits (256kb) against oversized payloads", async () => {
    const env = loadEnv({ NODE_ENV: "test", LOG_LEVEL: "silent", MOCK_MODE: "true" });
    const app = createApp({ env });
    const huge = "x".repeat(300 * 1024);
    const res = await request(app).post("/api/v1/candidates").send({ data: huge });
    expect(res.status).toBe(413);
  });

  it("rate limits excessive requests with HTTP 429 and Retry-After", async () => {
    const testApp = express();
    testApp.use(createRateLimiter({ maxRequests: 2, windowMs: 60_000, enabled: true }));
    testApp.get("/ping", (_req, res) => res.json({ ok: true }));

    expect((await request(testApp).get("/ping")).status).toBe(200);
    expect((await request(testApp).get("/ping")).status).toBe(200);
    const limited = await request(testApp).get("/ping");
    expect(limited.status).toBe(429);
    expect(limited.headers["retry-after"]).toBeTruthy();
    expect(limited.body.error.code).toBe("RATE_LIMIT_EXCEEDED");
  });
});
