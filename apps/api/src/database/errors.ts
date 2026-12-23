import { Prisma } from "@prisma/client";
import { AppError, badRequestError, conflictError, notFoundError } from "../shared/errors.js";

export function mapDatabaseError(err: unknown): AppError {
  if (err instanceof AppError) {
    return err;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    switch (err.code) {
      case "P2002":
        return conflictError("A record with the same unique identifier already exists", {
          target: err.meta?.target,
        });
      case "P2025":
        return notFoundError("Requested record was not found");
      case "P2003":
        return badRequestError("Referenced record does not exist", {
          field: err.meta?.field_name,
        });
      default:
        return new AppError(500, "DATABASE_ERROR", "Database operation failed");
    }
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    return badRequestError("Invalid database query parameters");
  }

  return new AppError(500, "DATABASE_ERROR", "Unexpected database error");
}

export function isUniqueConstraintError(err: unknown): boolean {
  return err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002";
}
