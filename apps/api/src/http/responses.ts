import {
  createErrorResponse,
  createSuccessResponse
} from "@agents-use/shared";

import type { RouteResponse } from "./routes";

export function ok<T>(data: T, statusCode = 200): RouteResponse {
  return {
    statusCode,
    body: createSuccessResponse(data)
  };
}

export function fail(
  statusCode: number,
  code: string,
  message: string,
  details?: Record<string, unknown>
): RouteResponse {
  return {
    statusCode,
    body: createErrorResponse(code, message, details)
  };
}
