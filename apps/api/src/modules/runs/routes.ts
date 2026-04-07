import type { FastifySchema } from "fastify";

import type { AiGatewayError } from "@agents-use/shared";
import { runCreateRequestSchema } from "@agents-use/shared";

import type { AuthContext } from "../../http/auth-placeholder";
import { HttpError } from "../../http/errors";
import { ok } from "../../http/responses";
import { createRouteModule } from "../../http/routes";
import { createRunsService, type RunsService } from "./service";

const jsonValueOpenApiSchema = {
  anyOf: [
    { type: "string" },
    { type: "number" },
    { type: "boolean" },
    { type: "null" },
    { type: "object", additionalProperties: true },
    { type: "array", items: {} }
  ]
} as const;

const createRunRequestBodySchema = {
  type: "object",
  additionalProperties: false,
  required: ["agentEntryId", "input"],
  properties: {
    agentEntryId: {
      type: "string",
      minLength: 1
    },
    input: jsonValueOpenApiSchema
  }
} as const satisfies FastifySchema["body"];

const runCreateResponseSchema = {
  type: "object",
  additionalProperties: false,
  required: ["code", "data", "msg"],
  properties: {
    code: { type: "number", const: 0 },
    data: {
      type: "object",
      additionalProperties: false,
      required: ["runId", "status"],
      properties: {
        runId: { type: "string", minLength: 1 },
        status: {
          type: "string",
          enum: ["pending", "running", "waiting_input", "completed", "failed", "cancelled"]
        },
        redirectPath: { type: "string", minLength: 1 }
      }
    },
    msg: { type: "string" }
  }
} as const;

const artifactSchema = {
  type: "object",
  additionalProperties: false,
  required: ["id", "runId", "kind", "title", "payload", "order"],
  properties: {
    id: { type: "string", minLength: 1 },
    runId: { type: "string", minLength: 1 },
    kind: { type: "string", minLength: 1 },
    title: { type: "string", minLength: 1 },
    payload: { type: "object", additionalProperties: true },
    order: { type: "integer", minimum: 0 }
  }
} as const;

const runWorkspaceResponseSchema = {
  type: "object",
  additionalProperties: false,
  required: ["code", "data", "msg"],
  properties: {
    code: { type: "number", const: 0 },
    data: {
      type: "object",
      additionalProperties: false,
      required: ["run", "agentEntry", "artifacts"],
      properties: {
        run: {
          type: "object",
          additionalProperties: false,
          required: [
            "id",
            "agentEntryId",
            "userId",
            "status",
            "summary",
            "resultText",
            "mastraThreadId",
            "mastraRunId",
            "startedAt",
            "completedAt",
            "errorCode"
          ],
          properties: {
            id: { type: "string", minLength: 1 },
            agentEntryId: { type: "string", minLength: 1 },
            userId: { type: "string", minLength: 1 },
            status: {
              type: "string",
              enum: ["pending", "running", "waiting_input", "completed", "failed", "cancelled"]
            },
            summary: { type: ["string", "null"] },
            resultText: { type: ["string", "null"] },
            mastraThreadId: { type: ["string", "null"] },
            mastraRunId: { type: ["string", "null"] },
            startedAt: { type: "string", format: "date-time" },
            completedAt: { type: ["string", "null"], format: "date-time" },
            errorCode: { type: ["string", "null"] }
          }
        },
        agentEntry: {
          type: "object",
          additionalProperties: true
        },
        artifacts: {
          type: "array",
          items: artifactSchema
        }
      }
    },
    msg: { type: "string" }
  }
} as const;

export type RunsRouteModuleOptions = {
  service?: RunsService;
};

export function createRunsRouteModule(
  options: RunsRouteModuleOptions = {}
) {
  let service = options.service;

  function getService() {
    if (service === undefined) {
      service = createRunsService();
    }

    return service;
  }

  return createRouteModule("runs", [
    {
      auth: "optional",
      method: "POST",
      path: "/api/runs",
      schema: {
        operationId: "postRunCreate",
        summary: "创建并执行 workflow Run",
        description: "使用统一 Run 接口桥接 workflow 目标执行。",
        tags: ["runs"],
        body: createRunRequestBodySchema,
        response: {
          200: runCreateResponseSchema
        }
      },
      async handler({ auth, readJsonBody }) {
        const body = await readJsonBody<unknown>();
        const parsed = runCreateRequestSchema.safeParse(body);

        if (!parsed.success) {
          throw new HttpError({
            code: "INVALID_REQUEST",
            message: "Run create payload is invalid.",
            statusCode: 400,
            details: {
              errors: parsed.error.flatten().fieldErrors
            }
          });
        }

        try {
          const identity = toRunsIdentity(auth);
          const result = await getService().createRun({
            agentEntryId: parsed.data.agentEntryId,
            rawInput: parsed.data.input,
            ...(identity === undefined ? {} : { identity })
          });

          return ok(result);
        } catch (error) {
          if (isAiGatewayError(error)) {
            throw toRuntimeHttpError(error);
          }

          throw error;
        }
      }
    },
    {
      auth: "optional",
      method: "GET",
      path: "/api/runs/:id",
      schema: {
        operationId: "getRunWorkspace",
        summary: "获取 Run 工作台数据",
        description: "返回 Run、关联 AgentEntry 与已归档 Artifact。",
        tags: ["runs"],
        params: {
          type: "object",
          additionalProperties: false,
          required: ["id"],
          properties: {
            id: { type: "string", minLength: 1 }
          }
        },
        response: {
          200: runWorkspaceResponseSchema
        }
      },
      async handler({ params }) {
        const runId = params.id;

        if (runId === undefined) {
          throw new HttpError({
            code: "INVALID_REQUEST",
            message: "Run id is required.",
            statusCode: 400
          });
        }

        let workspace: Awaited<ReturnType<RunsService["getRunWorkspace"]>>;

        try {
          workspace = await getService().getRunWorkspace(runId);
        } catch (error) {
          if (isAiGatewayError(error)) {
            throw toRuntimeHttpError(error);
          }

          throw error;
        }

        if (workspace === null) {
          throw new HttpError({
            code: "RUN_NOT_FOUND",
            message: "Requested run was not found.",
            statusCode: 404,
            details: {
              runId
            }
          });
        }

        return ok(workspace);
      }
    }
  ]);
}

export const runsRouteModule = createRunsRouteModule();

function toRunsIdentity(auth: AuthContext) {
  return auth.isAuthenticated && auth.userId
    ? auth.role === undefined
      ? { userId: auth.userId }
      : { userId: auth.userId, role: auth.role }
    : undefined;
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

function toRuntimeHttpError(error: AiGatewayError) {
  return new HttpError({
    code: error.code,
    message: error.message,
    statusCode: error.code === "RUNTIME_TARGET_NOT_FOUND" ? 404 : 502,
    details: {
      retryable: error.retryable
    }
  });
}
