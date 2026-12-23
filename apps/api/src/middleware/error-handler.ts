import type { ErrorRequestHandler, RequestHandler } from "express";
import { ZodError } from "zod";
import type { ApiErrorResponse } from "@ai-interviewer/contracts";
import { AppError, notFoundError } from "../shared/errors.js";
import type { AppLogger } from "../shared/logger.js";

function getRequestId(req: Parameters<RequestHandler>[0]): string | undefined {
  return typeof req.id === "string" || typeof req.id === "number" ? String(req.id) : undefined;
}

export const notFoundHandler: RequestHandler = (req, _res, next) => {
  next(notFoundError(`Route ${req.method} ${req.path} not found`));
};

export function createErrorHandler(logger: AppLogger): ErrorRequestHandler {
  return (err, req, res, _next) => {
    const requestId = getRequestId(req);

    if (err instanceof ZodError) {
      const payload: ApiErrorResponse = {
        error: {
          code: "VALIDATION_ERROR",
          message: "Request validation failed",
          details: err.flatten(),
          ...(requestId ? { requestId } : {}),
        },
      };
      res.status(400).json(payload);
      return;
    }

    if (err instanceof AppError) {
      const payload: ApiErrorResponse = {
        error: {
          code: err.code,
          message: err.message,
          ...(err.details !== undefined ? { details: err.details } : {}),
          ...(requestId ? { requestId } : {}),
        },
      };
      res.status(err.statusCode).json(payload);
      return;
    }

    if (typeof err === "object" && err !== null && "type" in err) {
      const parserErr = err as { type?: string };
      if (parserErr.type === "entity.too.large") {
        res.status(413).json({
          error: {
            code: "PAYLOAD_TOO_LARGE",
            message: "Request body exceeds maximum allowed size",
            ...(requestId ? { requestId } : {}),
          },
        } satisfies ApiErrorResponse);
        return;
      }
      if (parserErr.type === "entity.parse.failed") {
        res.status(400).json({
          error: {
            code: "INVALID_JSON",
            message: "Request body contains invalid JSON",
            ...(requestId ? { requestId } : {}),
          },
        } satisfies ApiErrorResponse);
        return;
      }
    }

    logger.error({ err, requestId, path: req.path, method: req.method }, "Unhandled server error");

    const payload: ApiErrorResponse = {
      error: {
        code: "INTERNAL_SERVER_ERROR",
        message: "An unexpected internal error occurred",
        ...(requestId ? { requestId } : {}),
      },
    };
    res.status(500).json(payload);
  };
}
