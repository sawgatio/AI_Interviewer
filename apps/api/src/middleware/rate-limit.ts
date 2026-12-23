import type { RequestHandler } from "express";
import type { ApiErrorResponse } from "@ai-interviewer/contracts";

interface Bucket {
  count: number;
  resetAt: number;
}

/**
 * Simple in-memory per-IP rate limiter for single-instance MVP protection.
 * Returns HTTP 429 with Retry-After header when a client exceeds the window budget.
 */
export function createRateLimiter(options: {
  maxRequests: number;
  windowMs: number;
  enabled?: boolean;
}): RequestHandler {
  const buckets = new Map<string, Bucket>();

  return (req, res, next) => {
    if (options.enabled === false) {
      next();
      return;
    }

    const now = Date.now();
    const key = req.ip || req.socket.remoteAddress || "unknown";
    const existing = buckets.get(key);

    if (!existing || now >= existing.resetAt) {
      // Opportunistic cleanup to keep memory bounded
      if (buckets.size > 5000) {
        for (const [k, v] of buckets.entries()) {
          if (now >= v.resetAt) buckets.delete(k);
        }
      }
      buckets.set(key, { count: 1, resetAt: now + options.windowMs });
      next();
      return;
    }

    existing.count += 1;
    if (existing.count > options.maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));
      res.setHeader("Retry-After", String(retryAfterSeconds));
      const payload: ApiErrorResponse = {
        error: {
          code: "RATE_LIMIT_EXCEEDED",
          message: `Too many requests. Please retry after ${retryAfterSeconds}s.`,
        },
      };
      res.status(429).json(payload);
      return;
    }

    next();
  };
}
