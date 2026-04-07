import { randomUUID } from "node:crypto";

import type {
  AgentEntry,
  JsonValue,
  Run,
  RunCreateResult,
  RunWorkspacePayload
} from "@agents-use/shared";
import { mergeRuntimeSchemaWithOverlay, toRuntimeSchemaRecord } from "@agents-use/shared";
import {
  createMastraGateway,
  type MastraGateway,
  type MastraGatewayIdentity
} from "@agents-use/ai-sdk";
import {
  createPrismaProductDomainRepository,
  ProductDomainRepository
} from "@agents-use/database";

import type { AuthRole } from "../../http/auth-placeholder";
import { HttpError } from "../../http/errors";

export type RunsIdentity = {
  userId: string;
  role?: AuthRole;
};

export type RunsService = {
  createRun(input: {
    agentEntryId: string;
    identity?: RunsIdentity;
    rawInput: JsonValue;
  }): Promise<RunCreateResult>;
  getRunWorkspace(runId: string): Promise<RunWorkspacePayload | null>;
};

export type RunsServiceOptions = {
  gateway?: MastraGateway;
  repository?: ProductDomainRepository;
};

export function createRunsService(
  options: RunsServiceOptions = {}
): RunsService {
  const gateway = options.gateway ?? createMastraGateway();
  const repository = options.repository ?? createPrismaProductDomainRepository();

  return {
    async createRun(input) {
      const identity = toEffectiveIdentity(input.identity);
      const entry = await repository.findAgentEntryById(input.agentEntryId);

      if (entry === null || entry.status !== "active") {
        throw new HttpError({
          code: "AGENT_ENTRY_NOT_FOUND",
          message: "Requested agent entry was not found.",
          statusCode: 404,
          details: {
            agentEntryId: input.agentEntryId
          }
        });
      }

      if (entry.targetType !== "workflow") {
        throw new HttpError({
          code: "RUN_TARGET_UNSUPPORTED",
          message: "Only workflow targets are currently supported by POST /api/runs.",
          statusCode: 400,
          details: {
            targetType: entry.targetType
          }
        });
      }

      const workflowDetail = await gateway.getWorkflowDetail({
        identity: toMastraIdentity(identity),
        workflowId: entry.targetId
      });
      const validationErrors = validateInputAgainstRuntimeSchema(
        workflowDetail.inputSchema,
        input.rawInput
      );

      if (validationErrors.length > 0) {
        throw new HttpError({
          code: "INVALID_REQUEST",
          message: "Workflow input does not match the runtime schema.",
          statusCode: 400,
          details: {
            errors: validationErrors
          }
        });
      }

      const runId = randomUUID();
      await repository.createRun({
        id: runId,
        agentEntryId: entry.id,
        userId: identity.userId,
        status: "pending",
        summary: "运行已创建，等待 Runtime 执行。",
        resultText: null,
        mastraRunId: runId,
        startedAt: new Date().toISOString()
      });

      try {
        const runtimeRun = await gateway.executeWorkflow({
          identity: toMastraIdentity(identity),
          workflowId: entry.targetId,
          runId,
          input: input.rawInput
        });

        await repository.updateRun({
          id: runId,
          status: runtimeRun.status,
          summary: runtimeRun.summary,
          resultText: toResultText(runtimeRun.result),
          mastraRunId: runtimeRun.runId,
          completedAt: shouldMarkRunCompleted(runtimeRun.status)
            ? new Date().toISOString()
            : null,
          errorCode: runtimeRun.status === "failed" ? "RUNTIME_EXECUTION_FAILED" : null
        });

        await persistWorkflowArtifacts(repository, runId, runtimeRun);

        return {
          runId,
          status: runtimeRun.status,
          redirectPath: `/runs/${runId}`
        };
      } catch (error) {
        const message = error instanceof Error ? error.message : "Workflow execution failed.";

        await repository.updateRun({
          id: runId,
          status: "failed",
          summary: message,
          resultText: null,
          mastraRunId: runId,
          completedAt: new Date().toISOString(),
          errorCode: extractErrorCode(error)
        });

        return {
          runId,
          status: "failed",
          redirectPath: `/runs/${runId}`
        };
      }
    },
    async getRunWorkspace(runId) {
      const run = await repository.findRunById(runId);

      if (run === null) {
        return null;
      }

      const entry = await repository.findAgentEntryById(run.agentEntryId);

      if (entry === null) {
        throw new HttpError({
          code: "AGENT_ENTRY_NOT_FOUND",
          message: "Run references a missing agent entry.",
          statusCode: 500,
          details: {
            runId,
            agentEntryId: run.agentEntryId
          }
        });
      }

      const artifacts = await repository.listArtifactsByRunId(runId);

      return {
        run,
        agentEntry: await hydrateWorkflowEntry(entry, gateway, identityFromRun(run)),
        artifacts
      };
    }
  };
}

async function persistWorkflowArtifacts(
  repository: ProductDomainRepository,
  runId: string,
  runtimeRun: {
    result: unknown;
    steps: unknown;
    status: Run["status"];
    summary: string | null;
    errorMessage: string | null;
  }
) {
  const artifacts: Array<{
    kind: "steps" | "task-result";
    order: number;
    payload: Record<string, unknown>;
    title: string;
  }> = [];

  if (runtimeRun.result !== undefined && runtimeRun.result !== null) {
    artifacts.push({
      kind: "task-result",
      order: 0,
      title: "Workflow 结果",
      payload: {
        result: toArtifactJsonValue(runtimeRun.result),
        status: runtimeRun.status,
        ...(runtimeRun.summary === null ? {} : { summary: runtimeRun.summary })
      }
    });
  }

  if (runtimeRun.steps !== undefined && runtimeRun.steps !== null) {
    artifacts.push({
      kind: "steps",
      order: artifacts.length,
      title: "Workflow 步骤摘要",
      payload: {
        steps: toArtifactJsonValue(runtimeRun.steps)
      }
    });
  }

  if (runtimeRun.status === "waiting_input") {
    artifacts.push({
      kind: "task-result",
      order: artifacts.length,
      title: "等待补充输入",
      payload: {
        status: runtimeRun.status,
        message: runtimeRun.errorMessage ?? runtimeRun.summary ?? "运行等待继续输入。"
      }
    });
  }

  if (artifacts.length === 0) {
    return;
  }

  await repository.createArtifacts(
    artifacts.map((artifact) => ({
      runId,
      kind: artifact.kind,
      title: artifact.title,
      payload: artifact.payload,
      order: artifact.order
    }))
  );
}

function toEffectiveIdentity(identity: RunsIdentity | undefined): RunsIdentity {
  if (identity !== undefined) {
    return identity;
  }

  return {
    userId: process.env.PRODUCT_API_GUEST_USER_ID ?? "product-guest-user"
  };
}

function toMastraIdentity(identity: RunsIdentity): MastraGatewayIdentity {
  return identity.role === undefined
    ? { userId: identity.userId }
    : { userId: identity.userId, role: identity.role };
}

function identityFromRun(run: Run): RunsIdentity {
  return {
    userId: run.userId
  };
}

async function hydrateWorkflowEntry(
  entry: AgentEntry,
  gateway: MastraGateway,
  identity: RunsIdentity
): Promise<AgentEntry> {
  if (entry.targetType !== "workflow") {
    return entry;
  }

  const detail = await gateway.getWorkflowDetail({
    identity: toMastraIdentity(identity),
    workflowId: entry.targetId
  });

  return {
    ...entry,
    inputSchema: mergeRuntimeSchemaWithOverlay(
      toRuntimeSchemaRecord(detail.inputSchema),
      entry.detailConfig.formSchema
    )
  };
}

function validateInputAgainstRuntimeSchema(
  schemaDocument: string | Record<string, unknown> | null | undefined,
  value: JsonValue
) {
  const schema = toRuntimeSchemaRecord(schemaDocument);

  if (Object.keys(schema).length === 0) {
    return [];
  }

  return validateValueAgainstSchema(schema, value, "$");
}

function validateValueAgainstSchema(
  schema: Record<string, unknown>,
  value: JsonValue,
  path: string
): string[] {
  const oneOf = Array.isArray(schema.oneOf)
    ? schema.oneOf.filter(isPlainObject)
    : Array.isArray(schema.anyOf)
      ? schema.anyOf.filter(isPlainObject)
      : [];

  if (oneOf.length > 0) {
    const matched = oneOf.some((branch) => validateValueAgainstSchema(branch, value, path).length === 0);

    return matched ? [] : [`${path} 不符合任一候选 schema。`];
  }

  if (Array.isArray(schema.enum) && schema.enum.length > 0) {
    return schema.enum.some((candidate) => deepEqualJsonValue(candidate, value))
      ? []
      : [`${path} 不在允许枚举值中。`];
  }

  switch (schema.type) {
    case "object":
      if (!isPlainObject(value)) {
        return [`${path} 必须为对象。`];
      }

      return validateObjectSchema(schema, value as Record<string, unknown>, path);
    case "array":
      if (!Array.isArray(value)) {
        return [`${path} 必须为数组。`];
      }

      if (!isPlainObject(schema.items)) {
        return [];
      }

      return value.flatMap((item, index) =>
        validateValueAgainstSchema(schema.items as Record<string, unknown>, item, `${path}[${index}]`)
      );
    case "number":
      return typeof value === "number" ? [] : [`${path} 必须为 number。`];
    case "integer":
      return typeof value === "number" && Number.isInteger(value)
        ? []
        : [`${path} 必须为 integer。`];
    case "boolean":
      return typeof value === "boolean" ? [] : [`${path} 必须为 boolean。`];
    case "null":
      return value === null ? [] : [`${path} 必须为 null。`];
    case "string":
    default:
      if (schema.type === undefined) {
        return [];
      }

      return typeof value === "string" ? [] : [`${path} 必须为 string。`];
  }
}

function validateObjectSchema(
  schema: Record<string, unknown>,
  value: Record<string, unknown>,
  path: string
) {
  const errors: string[] = [];
  const requiredFields = Array.isArray(schema.required)
    ? schema.required.filter((item): item is string => typeof item === "string")
    : [];

  for (const field of requiredFields) {
    if (!(field in value)) {
      errors.push(`${path}.${field} 缺少必填字段。`);
    }
  }

  const properties = isPlainObject(schema.properties) ? schema.properties : {};

  for (const [field, fieldValue] of Object.entries(value)) {
    const fieldSchema = properties[field];

    if (!isPlainObject(fieldSchema)) {
      continue;
    }

    errors.push(
      ...validateValueAgainstSchema(
        fieldSchema as Record<string, unknown>,
        fieldValue as JsonValue,
        `${path}.${field}`
      )
    );
  }

  return errors;
}

function deepEqualJsonValue(left: unknown, right: JsonValue): boolean {
  return JSON.stringify(left) === JSON.stringify(right);
}

function toResultText(result: unknown): string | null {
  if (result === undefined || result === null) {
    return null;
  }

  if (typeof result === "string") {
    return result;
  }

  try {
    return JSON.stringify(result);
  } catch {
    return String(result);
  }
}

function toArtifactJsonValue(value: unknown): JsonValue {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }

  if (Array.isArray(value)) {
    return value.map((item) => toArtifactJsonValue(item));
  }

  if (isPlainObject(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, toArtifactJsonValue(item)])
    );
  }

  return String(value);
}

function shouldMarkRunCompleted(status: Run["status"]) {
  return status === "completed" || status === "failed" || status === "cancelled";
}

function extractErrorCode(error: unknown) {
  if (!error || typeof error !== "object") {
    return "RUNTIME_UNKNOWN_ERROR";
  }

  const code = (error as { code?: unknown }).code;

  return typeof code === "string" && code.trim() !== "" ? code : "RUNTIME_UNKNOWN_ERROR";
}

function isPlainObject(value: unknown): value is Record<string, any> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}
