import type { AiGatewayError, AgentEntry, AgentEntryListItem } from "@agents-use/shared";

import type { AuthContext } from "../../http/auth-placeholder";
import { HttpError } from "../../http/errors";
import { ok } from "../../http/responses";
import { createRouteModule } from "../../http/routes";
import {
  createMastraBackedAgentEntriesCatalog,
  type AgentEntriesCatalog
} from "./service";

const listAgentEntriesSuccessResponseSchema = {
  type: "object",
  additionalProperties: false,
  required: ["code", "data", "msg"],
  properties: {
    code: { type: "number", const: 0 },
    data: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: [
          "category",
          "description",
          "id",
          "key",
          "name",
          "sortOrder",
          "status"
        ],
        properties: {
          id: { type: "string", minLength: 1 },
          key: { type: "string", minLength: 1 },
          name: { type: "string", minLength: 1 },
          description: { type: "string", minLength: 1 },
          category: { type: "string", minLength: 1 },
          status: { type: "string", const: "active" },
          sortOrder: { type: "integer" }
        }
      }
    },
    msg: { type: "string" }
  }
} as const;

const agentDetailConfigJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: ["mode"],
  properties: {
    mode: {
      type: "string",
      enum: ["form", "chat", "hybrid"]
    },
    summary: { type: "string" },
    submitLabel: { type: "string" },
    formSchema: {
      type: "object",
      additionalProperties: true
    },
    initialInput: {
      type: "object",
      additionalProperties: true
    },
    composerPlaceholder: { type: "string" },
    welcomeMessage: { type: "string" },
    suggestedPrompts: {
      type: "array",
      items: { type: "string" }
    },
    highlights: {
      type: "array",
      items: { type: "string" }
    }
  }
} as const;

const getAgentEntryDetailSuccessResponseSchema = {
  type: "object",
  additionalProperties: false,
  required: ["code", "data", "msg"],
  properties: {
    code: { type: "number", const: 0 },
    data: {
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
        status: { type: "string", const: "active" },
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
        detailConfig: agentDetailConfigJsonSchema,
        sortOrder: { type: "integer" }
      }
    },
    msg: { type: "string" }
  }
} as const;

export type AgentEntriesRouteModuleOptions = {
  catalog?: AgentEntriesCatalog;
};

export function createAgentEntriesRouteModule(
  options: AgentEntriesRouteModuleOptions = {}
) {
  let catalog = options.catalog;

  function getCatalog(): AgentEntriesCatalog {
    if (catalog === undefined) {
      catalog = createMastraBackedAgentEntriesCatalog();
    }

    return catalog;
  }

  return createRouteModule("agent-entries", [
    {
      auth: "public",
      method: "GET",
      path: "/api/agent-entries",
      schema: {
        operationId: "getAgentEntries",
        summary: "获取 Agent 广场列表",
        description: "返回用户可见的 active Agent Entry 列表。",
        tags: ["agent-entries"],
        response: {
          200: listAgentEntriesSuccessResponseSchema
        }
      },
      async handler({ auth }) {
        try {
          const entries = await getCatalog().listEntries(toCatalogIdentity(auth));

          return ok(toVisibleListItems(entries));
        } catch (error) {
          if (isAiGatewayError(error)) {
            throw toRuntimeHttpError(error);
          }

          throw error;
        }
      }
    },
    {
      auth: "public",
      method: "GET",
      path: "/api/agent-entries/:key",
      schema: {
        operationId: "getAgentEntryDetail",
        summary: "获取 Agent 详情",
        description: "返回单个可见 Agent Entry 的详情及详情页渲染配置。",
        tags: ["agent-entries"],
        params: {
          type: "object",
          additionalProperties: false,
          required: ["key"],
          properties: {
            key: { type: "string", minLength: 1 }
          }
        },
        response: {
          200: getAgentEntryDetailSuccessResponseSchema
        }
      },
      async handler({ auth, params }) {
        try {
          const key = params.key;

          if (key === undefined) {
            throw new HttpError({
              code: "INVALID_REQUEST",
              message: "Agent key is required.",
              statusCode: 400
            });
          }

          const entry = await getCatalog().getEntryByKey(key, toCatalogIdentity(auth));

          if (entry === null || entry.status !== "active") {
            throw new HttpError({
              code: "AGENT_ENTRY_NOT_FOUND",
              message: "Requested agent entry was not found.",
              statusCode: 404,
              details: {
                key
              }
            });
          }

          return ok(entry);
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

export const agentEntriesRouteModule = createAgentEntriesRouteModule();

function toVisibleListItems(entries: readonly AgentEntry[]): AgentEntryListItem[] {
  return entries
    .filter((entry) => entry.status === "active")
    .sort((left, right) => left.sortOrder - right.sortOrder || left.name.localeCompare(right.name))
    .map((entry) => ({
      id: entry.id,
      key: entry.key,
      name: entry.name,
      description: entry.description,
      category: entry.category,
      status: "active",
      sortOrder: entry.sortOrder
    }));
}

function toCatalogIdentity(auth: AuthContext) {
  return auth.isAuthenticated && auth.userId
    ? auth.role === undefined
      ? { userId: auth.userId }
      : { userId: auth.userId, role: auth.role }
    : undefined;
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
