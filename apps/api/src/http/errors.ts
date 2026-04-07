import { createErrorResponse, type ApiResponse } from "@agents-use/shared";

export class HttpError extends Error {
  readonly code: string;
  readonly statusCode: number;
  readonly details?: Record<string, unknown>;

  constructor(input: {
    code: string;
    message: string;
    statusCode: number;
    details?: Record<string, unknown>;
  }) {
    super(input.message);
    this.name = "HttpError";
    this.code = input.code;
    this.statusCode = input.statusCode;

    if (input.details !== undefined) {
      this.details = input.details;
    }
  }
}

export function normalizeErrorResponse(
  error: unknown,
  requestId: string
): {
  statusCode: number;
  body: ApiResponse<never>;
} {
  if (error instanceof HttpError) {
    const details =
      error.details === undefined
        ? { requestId }
        : { requestId, ...error.details };

    return {
      statusCode: error.statusCode,
      body: createErrorResponse(error.code, error.message, details)
    };
  }

  if (isFastifyClientError(error)) {
    return {
      statusCode: error.statusCode,
      body: createErrorResponse(
        error.statusCode >= 500 ? "INTERNAL_SERVER_ERROR" : "INVALID_REQUEST",
        error.statusCode >= 500 ? "Internal server error." : error.message,
        {
          requestId,
          source: error.code
        }
      )
    };
  }

  const cause = error instanceof Error ? error.message : String(error);

  return {
    statusCode: 500,
    body: createErrorResponse("INTERNAL_SERVER_ERROR", "Internal server error.", {
      requestId,
      cause
    })
  };
}

function isFastifyClientError(
  error: unknown
): error is Error & { code?: string; statusCode: number } {
  return (
    error instanceof Error &&
    typeof (error as { statusCode?: unknown }).statusCode === "number"
  );
}
