export type InterviewEngineErrorCode =
  | "INVALID_TRANSITION"
  | "INVALID_QUESTION_SEQUENCE"
  | "NO_ACTIVE_QUESTION"
  | "QUESTION_SKIP_NOT_ALLOWED"
  | "QUESTION_ALREADY_COMPLETED"
  | "FOLLOW_UP_LIMIT_REACHED"
  | "ROUND_BOUNDARY_VIOLATION"
  | "EMPTY_RESPONSE";

export class InterviewEngineError extends Error {
  public readonly code: InterviewEngineErrorCode;
  public readonly details?: unknown;

  constructor(code: InterviewEngineErrorCode, message: string, details?: unknown) {
    super(message);
    this.name = "InterviewEngineError";
    this.code = code;
    this.details = details;
  }
}
