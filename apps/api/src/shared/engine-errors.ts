import { InterviewEngineError } from "@ai-interviewer/interview-engine";
import { AppError, badRequestError, conflictError, notFoundError } from "./errors.js";

export function mapEngineError(err: unknown): AppError {
  if (err instanceof AppError) {
    return err;
  }

  if (err instanceof InterviewEngineError) {
    switch (err.code) {
      case "NO_ACTIVE_QUESTION":
        return notFoundError(err.message);
      case "EMPTY_RESPONSE":
      case "INVALID_QUESTION_SEQUENCE":
      case "ROUND_BOUNDARY_VIOLATION":
        return badRequestError(err.message, { code: err.code });
      case "INVALID_TRANSITION":
      case "QUESTION_SKIP_NOT_ALLOWED":
      case "QUESTION_ALREADY_COMPLETED":
      case "FOLLOW_UP_LIMIT_REACHED":
        return conflictError(err.message, { code: err.code });
      default:
        return new AppError(409, err.code, err.message, err.details);
    }
  }

  throw err;
}

export function forbiddenError(message = "Forbidden"): AppError {
  return new AppError(403, "FORBIDDEN", message);
}

export function assertCandidateOwnership(
  sessionCandidateId: string,
  requestedCandidateId: string | undefined,
): void {
  if (requestedCandidateId && sessionCandidateId !== requestedCandidateId) {
    throw forbiddenError("You do not have access to this interview session");
  }
}
