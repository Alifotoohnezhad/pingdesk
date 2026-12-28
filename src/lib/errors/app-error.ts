import type { ApiResponse } from "@/types/domain";
import { redactSensitiveData } from "@/lib/logging/redact";

export type AppErrorCode =
  | "BAD_REQUEST"
  | "VALIDATION_ERROR"
  | "UNAUTHORIZED"
  | "FORBIDDEN"
  | "NOT_FOUND"
  | "CONFLICT"
  | "RATE_LIMITED"
  | "PAYLOAD_TOO_LARGE"
  | "UNSUPPORTED_MEDIA_TYPE"
  | "ATTACHMENTS_DISABLED"
  | "EMAIL_DELIVERY_FAILED"
  | "INTERNAL_ERROR";

export class AppError extends Error {
  public readonly code: AppErrorCode;
  public readonly statusCode: number;
  public readonly details?: Readonly<Record<string, unknown>>;

  constructor(params: {
    code: AppErrorCode;
    message: string;
    statusCode: number;
    details?: Readonly<Record<string, unknown>>;
  }) {
    super(params.message);
    this.name = "AppError";
    this.code = params.code;
    this.statusCode = params.statusCode;
    if (params.details !== undefined) {
      this.details = params.details;
    }
  }
}

export function createSuccessResponse<T>(
  data: T,
  requestId: string,
  meta?: { nextCursor?: string | null; hasMore?: boolean },
): ApiResponse<T> {
  return {
    success: true,
    data,
    meta: meta ? { ...meta, requestId } : { requestId },
    error: null,
  };
}

/**
 * Safely serializes errors without exposing stack traces, DB errors, secrets, or internal 5xx details.
 */
export function toSafeApiError(
  error: unknown,
  requestId: string,
): { statusCode: number; body: ApiResponse<never> } {
  if (error instanceof AppError) {
    // Allow explicit 503 machine-readable operational errors (never exposing secrets/DB details)
    if (
      error.statusCode === 503 &&
      (error.code === "ATTACHMENTS_DISABLED" || error.code === "EMAIL_DELIVERY_FAILED")
    ) {
      return {
        statusCode: 503,
        body: {
          success: false,
          data: null,
          meta: null,
          error: {
            code: error.code,
            message: error.message,
            requestId,
          },
        },
      };
    }

    // Never expose internal messages or details on 5xx errors
    if (error.statusCode >= 500) {
      return {
        statusCode: error.statusCode,
        body: {
          success: false,
          data: null,
          meta: null,
          error: {
            code: "INTERNAL_ERROR",
            message: "An unexpected internal error occurred.",
            requestId,
          },
        },
      };
    }

    const safeDetails =
      error.details !== undefined
        ? (redactSensitiveData(error.details) as Readonly<Record<string, unknown>>)
        : undefined;

    return {
      statusCode: error.statusCode,
      body: {
        success: false,
        data: null,
        meta: null,
        error: {
          code: error.code,
          message: error.message,
          requestId,
          ...(safeDetails !== undefined ? { details: safeDetails } : {}),
        },
      },
    };
  }

  return {
    statusCode: 500,
    body: {
      success: false,
      data: null,
      meta: null,
      error: {
        code: "INTERNAL_ERROR",
        message: "An unexpected internal error occurred.",
        requestId,
      },
    },
  };
}
