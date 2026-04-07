import { createHmac } from "node:crypto";
import type { FastifySchema } from "fastify";

import type {
  AiGatewayError,
  MastraTarget,
  RuntimeChatSession
} from "@agents-use/shared";
import { mastraTargetSchema, runtimeChatSessionSchema } from "@agents-use/shared";
import {
  createMastraGateway,
  type MastraGateway
} from "@agents-use/ai-sdk";

import { HttpError } from "../../http/errors";
import { ok } from "../../http/responses";
import { createRouteModule } from "../../http/routes";

const connectivityRequestBodySchema = {
  type: "object",
  additionalProperties: false,
  required: ["targetId", "targetType"],
  properties: {
    targetType: {
      type: "string",
      enum: ["agent", "workflow"]
    },
    targetId: {
      type: "string",
      minLength: 1
    }
  }
} as const satisfies FastifySchema["body"];

const chatSessionRequestBodySchema = {
  type: "object",
  additionalProperties: false,
  required: ["agentId"],
  properties: {
    agentId: {
      type: "string",
      minLength: 1
    }
  }
} as const satisfies FastifySchema["body"];

const connectivitySuccessResponseSchema = {
  type: "object",
  additionalProperties: false,
  required: ["code", "data", "msg"],
  properties: {
    code: { type: "number", const: 0 },
    data: {
      type: "object",
      additionalProperties: false,
      required: ["auth", "checkedAt", "runtime", "target"],
      properties: {
        checkedAt: { type: "string", format: "date-time" },
        runtime: {
          type: "object",
          additionalProperties: false,
          required: ["baseUrl", "reachable", "statusCode"],
          properties: {
            baseUrl: { type: "string", format: "uri" },
            reachable: { type: "boolean", const: true },
            statusCode: { type: "number", minimum: 200, maximum: 299 }
          }
        },
        auth: {
          type: "object",
          additionalProperties: false,
          required: ["forwardedUserId", "mode", "verified"],
          properties: {
            mode: {
              type: "string",
              enum: ["user-header", "user-header+runtime-token", "runtime-token"]
            },
            forwardedUserId: { type: "string" },
            forwardedRole: { type: "string", enum: ["user", "admin"] },
            verified: { type: "boolean", const: true }
          }
        },
        target: {
          type: "object",
          additionalProperties: false,
          required: [
            "path",
            "reachable",
            "statusCode",
            "targetId",
            "targetType"
          ],
          properties: {
            targetType: { type: "string", enum: ["agent", "workflow"] },
            targetId: { type: "string" },
            path: { type: "string" },
            reachable: { type: "boolean", const: true },
            statusCode: { type: "number", minimum: 200, maximum: 299 }
          }
        }
      }
    },
    msg: { type: "string" }
  }
} as const;

const chatSessionSuccessResponseSchema = {
  type: "object",
  additionalProperties: false,
  required: ["code", "data", "msg"],
  properties: {
    code: { type: "number", const: 0 },
    data: {
      type: "object",
      additionalProperties: false,
      required: [
        "authMode",
        "accessToken",
        "expiresAt",
        "resourceId",
        "runtimeBaseUrl",
        "apiBasePath",
        "agentId",
        "streamPath",
        "generatePath",
        "createThreadPath"
      ],
      properties: {
        authMode: { type: "string", const: "jwt" },
        accessToken: { type: "string", minLength: 1 },
        expiresAt: { type: "string", format: "date-time" },
        resourceId: { type: "string", minLength: 1 },
        runtimeBaseUrl: { type: "string", format: "uri" },
        apiBasePath: { type: "string" },
        agentId: { type: "string", minLength: 1 },
        streamPath: { type: "string", minLength: 1 },
        generatePath: { type: "string", minLength: 1 },
        createThreadPath: { type: "string", minLength: 1 }
      }
    },
    msg: { type: "string" }
  }
} as const;

export type RuntimeRouteModuleOptions = {
  gateway?: MastraGateway;
};

export function createRuntimeRouteModule(
  options: RuntimeRouteModuleOptions = {}
) {
  const gateway = options.gateway ?? createMastraGateway();

  return createRouteModule("runtime", [
    {
      auth: "optional",
      method: "POST",
      path: "/api/runtime/chat-session",
      schema: {
        operationId: "postRuntimeChatSession",
        summary: "创建前端直连 Runtime 的聊天会话描述",
        description:
          "由 Product API 签发短生命周期 Runtime JWT，供前端直接访问公开 agent chat 接口。",
        tags: ["runtime"],
        body: chatSessionRequestBodySchema,
        response: {
          200: chatSessionSuccessResponseSchema
        }
      },
      async handler({ auth, readJsonBody }) {
        const body = await readJsonBody<unknown>();
        const agentId = parseChatSessionAgentId(body);

        return ok(
          createRuntimeChatSession({
            agentId,
            auth
          })
        );
      }
    },
    {
      auth: "required",
      method: "POST",
      path: "/api/runtime/connectivity-check",
      schema: {
        operationId: "postRuntimeConnectivityCheck",
        summary: "执行 Mastra Runtime 最小连通性验证",
        description:
          "使用受控身份对目标做最小 probe，验证目标映射、身份透传和 Runtime 可达性。",
        tags: ["runtime"],
        body: connectivityRequestBodySchema,
        response: {
          200: connectivitySuccessResponseSchema
        }
      },
      async handler({ auth, readJsonBody }) {
        const body = await readJsonBody<unknown>();
        const target = parseConnectivityTarget(body);

        try {
          const result = await gateway.checkConnectivity({
            identity: {
              userId: auth.userId!,
              ...(auth.role === undefined ? {} : { role: auth.role })
            },
            target
          });

          return ok(result);
        } catch (error) {
          throw toRuntimeHttpError(error);
        }
      }
    }
  ]);
}

function parseChatSessionAgentId(body: unknown): string {
  if (!body || typeof body !== "object") {
    throw invalidChatSessionPayload();
  }

  const agentId = (body as { agentId?: unknown }).agentId;

  if (typeof agentId !== "string" || agentId.trim() === "") {
    throw invalidChatSessionPayload();
  }

  return agentId.trim();
}

function parseConnectivityTarget(body: unknown): MastraTarget {
  const result = mastraTargetSchema.safeParse(body);

  if (result.success) {
    return result.data;
  }

  throw new HttpError({
    code: "INVALID_REQUEST",
    message: "Connectivity target payload is invalid.",
    statusCode: 400,
    details: {
      errors: result.error.flatten().fieldErrors
    }
  });
}

function createRuntimeChatSession(input: {
  agentId: string;
  auth: { isAuthenticated: boolean; userId?: string };
}): RuntimeChatSession {
  const resourceId =
    input.auth.isAuthenticated && input.auth.userId
      ? input.auth.userId
      : process.env.RUNTIME_CHAT_GUEST_USER_ID ?? "web-guest-user";
  const runtimeBaseUrl = normalizeRuntimeBaseUrl(
    process.env.MASTRA_RUNTIME_BASE_URL ?? "http://127.0.0.1:4111"
  );
  const apiBasePath = normalizeRuntimeApiBasePath(
    process.env.MASTRA_RUNTIME_API_BASE_PATH ?? "/api"
  );
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();
  const accessToken = signMastraJwt({
    sub: resourceId,
    email: `${resourceId}@agents-use.local`,
    name: input.auth.isAuthenticated ? resourceId : "Agents Use Guest",
    expiresAt
  });
  const encodedAgentId = encodeURIComponent(input.agentId);

  return runtimeChatSessionSchema.parse({
    authMode: "jwt",
    accessToken,
    expiresAt,
    resourceId,
    runtimeBaseUrl,
    apiBasePath,
    agentId: input.agentId,
    streamPath: `${apiBasePath}/agents/${encodedAgentId}/stream`,
    generatePath: `${apiBasePath}/agents/${encodedAgentId}/generate`,
    createThreadPath: `${apiBasePath}/memory/threads?agentId=${encodedAgentId}`
  });
}

function toRuntimeHttpError(error: unknown): HttpError {
  const normalized = isAiGatewayError(error)
    ? error
    : ({
        code: "RUNTIME_UNKNOWN_ERROR",
        message: error instanceof Error ? error.message : String(error),
        retryable: true
      } satisfies AiGatewayError);

  return new HttpError({
    code: normalized.code,
    message: normalized.message,
    statusCode: toStatusCode(normalized.code),
    details: {
      retryable: normalized.retryable
    }
  });
}

function toStatusCode(code: AiGatewayError["code"]): number {
  switch (code) {
    case "RUNTIME_UNAUTHORIZED":
      return 401;
    case "RUNTIME_TARGET_NOT_FOUND":
      return 404;
    case "RUNTIME_TIMEOUT":
      return 504;
    case "RUNTIME_BAD_RESPONSE":
    case "RUNTIME_STREAM_ABORTED":
    case "RUNTIME_UNKNOWN_ERROR":
      return 502;
  }
}

function isAiGatewayError(error: unknown): error is AiGatewayError {
  if (!error || typeof error !== "object") {
    return false;
  }

  const candidate = error as Partial<AiGatewayError>;

  return (
    typeof candidate.code === "string" &&
    typeof candidate.message === "string" &&
    typeof candidate.retryable === "boolean"
  );
}

function signMastraJwt(input: {
  sub: string;
  email: string;
  name: string;
  expiresAt: string;
}) {
  const secret = process.env.MASTRA_JWT_SECRET;

  if (!secret) {
    throw new HttpError({
      code: "RUNTIME_SESSION_UNAVAILABLE",
      message: "MASTRA_JWT_SECRET is not configured.",
      statusCode: 503
    });
  }

  const header = {
    alg: "HS256",
    typ: "JWT"
  };
  const issuedAt = Math.floor(Date.now() / 1000);
  const payload = {
    sub: input.sub,
    email: input.email,
    name: input.name,
    iat: issuedAt,
    exp: Math.floor(new Date(input.expiresAt).getTime() / 1000)
  };
  const encodedHeader = Buffer.from(JSON.stringify(header)).toString("base64url");
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const unsignedToken = `${encodedHeader}.${encodedPayload}`;
  const signature = createHmac("sha256", secret)
    .update(unsignedToken)
    .digest("base64url");

  return `${unsignedToken}.${signature}`;
}

function normalizeRuntimeBaseUrl(baseUrl: string) {
  return baseUrl.replace(/\/$/u, "");
}

function normalizeRuntimeApiBasePath(pathname: string) {
  if (pathname.trim() === "") {
    return "";
  }

  return pathname.startsWith("/") ? pathname.replace(/\/$/u, "") : `/${pathname.replace(/\/$/u, "")}`;
}

function invalidChatSessionPayload() {
  return new HttpError({
    code: "INVALID_REQUEST",
    message: "Runtime chat session payload is invalid.",
    statusCode: 400
  });
}
