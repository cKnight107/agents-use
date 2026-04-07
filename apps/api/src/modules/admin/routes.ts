import type { AiGatewayError } from "@agents-use/shared";

import type { AuthContext } from "../../http/auth-placeholder";
import { HttpError } from "../../http/errors";
import { ok } from "../../http/responses";
import { createRouteModule } from "../../http/routes";
import { createAdminCatalog, type AdminCatalog } from "./service";

const agentEntryResponseItemSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "id",
    "key",
    "name",
    "description",
    "category",
    "status",
    "targetType",
    "targetId",
    "inputSchema",
    "artifactSchema",
    "detailConfig",
    "sortOrder"
  ],
  properties: {
    id: { type: "string", minLength: 1 },
    key: { type: "string", minLength: 1 },
    name: { type: "string", minLength: 1 },
    description: { type: "string", minLength: 1 },
    category: { type: "string", minLength: 1 },
    status: { type: "string", enum: ["draft", "active", "inactive"] },
    targetType: { type: "string", enum: ["agent", "workflow"] },
    targetId: { type: "string", minLength: 1 },
    inputSchema: {
      type: "object",
      additionalProperties: true
    },
    artifactSchema: {
      type: "object",
      additionalProperties: true
    },
    detailConfig: {
      type: "object",
      additionalProperties: true
    },
    sortOrder: { type: "integer" }
  }
} as const;

const runtimeTargetCandidateSchema = {
  type: "object",
  additionalProperties: false,
  required: [
    "targetType",
    "targetId",
    "stepGraph",
    "suspendable",
    "resumable",
    "source"
  ],
  properties: {
    targetType: { type: "string", const: "workflow" },
    targetId: { type: "string", minLength: 1 },
    runtimeName: { type: "string" },
    runtimeDescription: { type: "string" },
    inputSchema: {
      anyOf: [
        { type: "object", additionalProperties: true },
        { type: "string" },
        { type: "null" }
      ]
    },
    outputSchema: {
      anyOf: [
        { type: "object", additionalProperties: true },
        { type: "string" },
        { type: "null" }
      ]
    },
    stepGraph: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["type"],
        properties: {
          type: { type: "string", minLength: 1 }
        }
      }
    },
    suspendable: { type: "boolean" },
    resumable: { type: "boolean" },
    source: { type: "string", const: "mastra" }
  }
} as const;

const workflowDetailSchema = {
  type: "object",
  additionalProperties: false,
  required: ["stepGraph", "steps", "allSteps"],
  properties: {
    name: { type: "string" },
    description: { type: "string" },
    inputSchema: {
      anyOf: [
        { type: "object", additionalProperties: true },
        { type: "string" },
        { type: "null" }
      ]
    },
    outputSchema: {
      anyOf: [
        { type: "object", additionalProperties: true },
        { type: "string" },
        { type: "null" }
      ]
    },
    stateSchema: {
      anyOf: [
        { type: "object", additionalProperties: true },
        { type: "string" },
        { type: "null" }
      ]
    },
    stepGraph: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["type"],
        properties: {
          type: { type: "string", minLength: 1 }
        }
      }
    },
    steps: {
      type: "object",
      additionalProperties: true
    },
    allSteps: {
      type: "object",
      additionalProperties: true
    },
    isProcessorWorkflow: { type: "boolean" }
  }
} as const;

const listResponseSchema = {
  type: "object",
  additionalProperties: false,
  required: ["code", "data", "msg"],
  properties: {
    code: { type: "number", const: 0 },
    data: {
      type: "array",
      items: agentEntryResponseItemSchema
    },
    msg: { type: "string" }
  }
} as const;

const runtimeTargetListResponseSchema = {
  type: "object",
  additionalProperties: false,
  required: ["code", "data", "msg"],
  properties: {
    code: { type: "number", const: 0 },
    data: {
      type: "array",
      items: runtimeTargetCandidateSchema
    },
    msg: { type: "string" }
  }
} as const;

const workflowDetailResponseSchema = {
  type: "object",
  additionalProperties: false,
  required: ["code", "data", "msg"],
  properties: {
    code: { type: "number", const: 0 },
    data: workflowDetailSchema,
    msg: { type: "string" }
  }
} as const;

export type AdminRouteModuleOptions = {
  catalog?: AdminCatalog;
};

export function createAdminRouteModule(
  options: AdminRouteModuleOptions = {}
) {
  let catalog = options.catalog;

  function getCatalog() {
    if (catalog === undefined) {
      catalog = createAdminCatalog();
    }

    return catalog;
  }

  return createRouteModule("admin", [
    {
      auth: "required",
      method: "GET",
      path: "/api/admin/agent-entries",
      schema: {
        operationId: "getAdminAgentEntries",
        summary: "获取后台目录项列表",
        description: "返回后台可见的全部 Agent Entry，包含 workflow 目标映射信息。",
        tags: ["admin"],
        response: {
          200: listResponseSchema
        }
      },
      async handler({ auth }) {
        const entries = await getCatalog().listAgentEntries(toAdminIdentity(auth));

        return ok(entries);
      }
    },
    {
      auth: "required",
      method: "GET",
      path: "/api/admin/runtime-targets",
      schema: {
        operationId: "getAdminRuntimeTargets",
        summary: "发现 Runtime 可配置目标",
        description: "当前支持 workflow 目录发现。",
        tags: ["admin"],
        querystring: {
          type: "object",
          additionalProperties: false,
          properties: {
            targetType: {
              type: "string",
              enum: ["workflow"]
            }
          }
        },
        response: {
          200: runtimeTargetListResponseSchema
        }
      },
      async handler({ auth, request }) {
        const targetType = readTargetTypeQuery(request.query);

        if (targetType !== "workflow") {
          throw new HttpError({
            code: "INVALID_REQUEST",
            message: "Only workflow runtime target discovery is currently supported.",
            statusCode: 400
          });
        }

        try {
          const targets = await getCatalog().listWorkflowTargets(toAdminIdentity(auth));

          return ok(targets);
        } catch (error) {
          if (isAiGatewayError(error)) {
            throw toRuntimeHttpError(error);
          }

          throw error;
        }
      }
    },
    {
      auth: "required",
      method: "GET",
      path: "/api/admin/runtime-targets/workflows/:workflowId",
      schema: {
        operationId: "getAdminWorkflowDetail",
        summary: "获取单个 workflow 详情",
        description: "返回 workflow 输入 schema、stepGraph 和步骤级 schema。",
        tags: ["admin"],
        params: {
          type: "object",
          additionalProperties: false,
          required: ["workflowId"],
          properties: {
            workflowId: { type: "string", minLength: 1 }
          }
        },
        response: {
          200: workflowDetailResponseSchema
        }
      },
      async handler({ auth, params }) {
        const workflowId = params.workflowId;

        if (workflowId === undefined) {
          throw new HttpError({
            code: "INVALID_REQUEST",
            message: "workflowId is required.",
            statusCode: 400
          });
        }

        try {
          const detail = await getCatalog().getWorkflowDetail(
            workflowId,
            toAdminIdentity(auth)
          );

          return ok(detail);
        } catch (error) {
          if (isAiGatewayError(error)) {
            throw toRuntimeHttpError(error);
          }

          throw error;
        }
      }
    }
  ]);
}

export const adminRouteModule = createAdminRouteModule();

function readTargetTypeQuery(query: unknown) {
  if (!query || typeof query !== "object") {
    return undefined;
  }

  const targetType = (query as { targetType?: unknown }).targetType;

  return typeof targetType === "string" ? targetType : undefined;
}

function toAdminIdentity(auth: AuthContext) {
  if (!auth.isAuthenticated || !auth.userId) {
    throw new HttpError({
      code: "UNAUTHORIZED",
      message: "Authentication is required for this route.",
      statusCode: 401
    });
  }

  return auth.role === undefined
    ? { userId: auth.userId }
    : { userId: auth.userId, role: auth.role };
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
