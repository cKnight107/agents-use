import type { IncomingHttpHeaders } from "node:http";
import type { FastifyRequest } from "fastify";

export type AuthRole = "user" | "admin";

export type AuthContext = {
  isAuthenticated: boolean;
  source: "placeholder";
  userId?: string;
  role?: AuthRole;
};

export function resolveAuthContext(headers: IncomingHttpHeaders): AuthContext {
  const userId =
    readHeaderValue(headers["x-user-id"]) ??
    process.env.DEV_AUTH_USER_ID ??
    "local-dev-user";
  const rawRole =
    readHeaderValue(headers["x-user-role"]) ??
    process.env.DEV_AUTH_USER_ROLE ??
    "admin";

  return {
    isAuthenticated: true,
    source: "placeholder",
    userId,
    role: rawRole === "admin" ? "admin" : "user"
  };
}

export function attachAuthContext(request: FastifyRequest): void {
  request.auth = resolveAuthContext(request.headers);
}

function readHeaderValue(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) {
    return value[0];
  }

  if (typeof value !== "string") {
    return undefined;
  }

  const trimmed = value.trim();

  return trimmed === "" ? undefined : trimmed;
}
