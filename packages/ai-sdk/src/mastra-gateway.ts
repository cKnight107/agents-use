import type {
  AiGatewayError,
  AiGatewayErrorCode,
  JsonValue,
  MastraConnectivityCheck,
  MastraTarget,
  RunStatus,
  RuntimeTargetCandidate,
  RuntimeWorkflowDetail
} from "@agents-use/shared";
import {
  runStatusSchema,
  runtimeWorkflowDetailSchema,
  runtimeWorkflowStepSchema
} from "@agents-use/shared";

export type MastraGatewayIdentity = {
  role?: "admin" | "user";
  userId: string;
};

export type MastraGatewayAuthMode =
  | "runtime-token"
  | "user-header"
  | "user-header+runtime-token";

export type MastraResolvedTarget = MastraTarget & {
  path: string;
};

export type MastraConnectivityInput = {
  identity: MastraGatewayIdentity;
  target: MastraTarget;
};

export type MastraListAgentsInput = {
  identity: MastraGatewayIdentity;
  partial?: boolean;
};

export type MastraListWorkflowsInput = {
  identity: MastraGatewayIdentity;
};

export type MastraGetWorkflowDetailInput = {
  identity: MastraGatewayIdentity;
  workflowId: string;
};

export type MastraGetWorkflowRunInput = {
  identity: MastraGatewayIdentity;
  workflowId: string;
  runId: string;
  fields?: string[];
};

export type MastraExecuteWorkflowInput = {
  identity: MastraGatewayIdentity;
  workflowId: string;
  runId: string;
  input: JsonValue;
};

export type MastraListedAgentStatus = "archived" | "draft" | "published";

export type MastraListedAgent = {
  id: string;
  name: string;
  description: string;
  provider?: string;
  status?: MastraListedAgentStatus;
};

export type MastraWorkflowRun = {
  workflowId: string;
  runId: string;
  rawStatus: string;
  status: RunStatus;
  result: unknown;
  error: unknown;
  steps: unknown;
  payload: unknown;
  summary: string | null;
  errorMessage: string | null;
};

export type MastraGatewayOptions = {
  apiPrefix?: string;
  baseUrl?: string;
  fetch?: typeof fetch;
  runtimeToken?: string;
  workflowTimeoutMs?: number;
  targetPathBuilders?: Partial<
    Record<MastraTarget["targetType"], (targetId: string) => string>
  >;
  timeoutMs?: number;
};

export type MastraGateway = {
  checkConnectivity: (
    input: MastraConnectivityInput
  ) => Promise<MastraConnectivityCheck>;
  listAgents: (input: MastraListAgentsInput) => Promise<MastraListedAgent[]>;
  listWorkflows: (
    input: MastraListWorkflowsInput
  ) => Promise<RuntimeTargetCandidate[]>;
  getWorkflowDetail: (
    input: MastraGetWorkflowDetailInput
  ) => Promise<RuntimeWorkflowDetail>;
  getWorkflowRun: (
    input: MastraGetWorkflowRunInput
  ) => Promise<MastraWorkflowRun>;
  executeWorkflow: (
    input: MastraExecuteWorkflowInput
  ) => Promise<MastraWorkflowRun>;
  resolveTarget: (target: MastraTarget) => MastraResolvedTarget;
};

const defaultTargetPathBuilders: Record<
  MastraTarget["targetType"],
  (targetId: string) => string
> = {
  agent: (targetId) => `agents/${encodeURIComponent(targetId)}`,
  workflow: (targetId) => `workflows/${encodeURIComponent(targetId)}`
};

export function createMastraGateway(
  options: MastraGatewayOptions = {}
): MastraGateway {
  const runtimeBaseInput =
    options.baseUrl ??
    process.env.MASTRA_RUNTIME_API_BASE_URL ??
    process.env.MASTRA_RUNTIME_BASE_URL ??
    "http://127.0.0.1:4111";
  const apiPrefix =
    options.apiPrefix ??
    (options.baseUrl === undefined &&
    process.env.MASTRA_RUNTIME_API_BASE_URL === undefined
      ? process.env.MASTRA_RUNTIME_API_PREFIX ?? ""
      : "");
  const baseUrl = normalizeBaseUrl(applyApiPrefix(runtimeBaseInput, apiPrefix));
  const fetchImpl = options.fetch ?? fetch;
  const timeoutMs = options.timeoutMs ?? 5_000;
  const workflowTimeoutMs = options.workflowTimeoutMs ?? Math.max(timeoutMs, 60_000);
  const runtimeToken =
    options.runtimeToken ??
    process.env.MASTRA_JWT_SECRET ??
    process.env.MASTRA_RUNTIME_TOKEN ??
    process.env.MASTRA_TOKEN;
  const targetPathBuilders = {
    ...defaultTargetPathBuilders,
    ...options.targetPathBuilders
  };

  async function requestJson(
    path: string,
    input: {
      identity: MastraGatewayIdentity;
      method?: "GET" | "POST";
      body?: unknown;
      searchParams?: Record<string, string | undefined>;
    }
  ) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    const requestUrl = resolveRuntimeUrl(baseUrl, path);

    for (const [key, value] of Object.entries(input.searchParams ?? {})) {
      if (value !== undefined) {
        requestUrl.searchParams.set(key, value);
      }
    }

    try {
      const response = await fetchImpl(requestUrl, {
        method: input.method ?? "GET",
        headers: buildRuntimeHeaders(input.identity, runtimeToken, input.body !== undefined),
        ...(input.body === undefined ? {} : { body: JSON.stringify(input.body) }),
        signal: controller.signal
      });

      ensureSuccessfulRuntimeResponse(response, {
        notFoundMessage:
          "Mastra target mapping is valid locally but the runtime target does not exist.",
        operation: requestUrl.toString()
      });

      return await readJsonResponse(response, requestUrl);
    } catch (error) {
      throw normalizeAiGatewayError(error);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async function requestVoid(
    path: string,
    input: {
      identity: MastraGatewayIdentity;
      method: "POST";
      body?: unknown;
      searchParams?: Record<string, string | undefined>;
    }
  ) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
    const requestUrl = resolveRuntimeUrl(baseUrl, path);

    for (const [key, value] of Object.entries(input.searchParams ?? {})) {
      if (value !== undefined) {
        requestUrl.searchParams.set(key, value);
      }
    }

    try {
      const response = await fetchImpl(requestUrl, {
        method: input.method,
        headers: buildRuntimeHeaders(input.identity, runtimeToken, input.body !== undefined),
        ...(input.body === undefined ? {} : { body: JSON.stringify(input.body) }),
        signal: controller.signal
      });

      ensureSuccessfulRuntimeResponse(response, {
        notFoundMessage:
          "Mastra target mapping is valid locally but the runtime target does not exist.",
        operation: requestUrl.toString()
      });

      await drainResponse(response);
    } catch (error) {
      throw normalizeAiGatewayError(error);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  async function requestWorkflowStream(
    path: string,
    input: {
      identity: MastraGatewayIdentity;
      method: "POST";
      body?: unknown;
      searchParams?: Record<string, string | undefined>;
    }
  ) {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), workflowTimeoutMs);
    const requestUrl = resolveRuntimeUrl(baseUrl, path);

    for (const [key, value] of Object.entries(input.searchParams ?? {})) {
      if (value !== undefined) {
        requestUrl.searchParams.set(key, value);
      }
    }

    try {
      const response = await fetchImpl(requestUrl, {
        method: input.method,
        headers: buildRuntimeHeaders(
          input.identity,
          runtimeToken,
          input.body !== undefined,
          "text/event-stream, application/x-ndjson, application/json"
        ),
        ...(input.body === undefined ? {} : { body: JSON.stringify(input.body) }),
        signal: controller.signal
      });

      ensureSuccessfulRuntimeResponse(response, {
        notFoundMessage:
          "Mastra target mapping is valid locally but the runtime target does not exist.",
        operation: requestUrl.toString()
      });

      await drainResponse(response);
    } catch (error) {
      if (isAbortError(error)) {
        throw createAiGatewayError(
          "RUNTIME_TIMEOUT",
          `Mastra runtime workflow stream timed out for ${requestUrl.toString()}.`,
          true
        );
      }

      throw normalizeAiGatewayError(error);
    } finally {
      clearTimeout(timeoutId);
    }
  }

  return {
    resolveTarget(target) {
      return {
        ...target,
        path: targetPathBuilders[target.targetType](target.targetId)
      };
    },
    async listAgents(input) {
      const payload = await requestJson("agents", {
        identity: input.identity,
        ...(input.partial === true
          ? {
              searchParams: {
                partial: "true"
              }
            }
          : {})
      });

      return parseListedAgents(payload);
    },
    async listWorkflows(input) {
      const payload = await requestJson("workflows", {
        identity: input.identity
      });

      return parseListedWorkflows(payload);
    },
    async getWorkflowDetail(input) {
      const payload = await requestJson(
        `workflows/${encodeURIComponent(input.workflowId)}`,
        {
          identity: input.identity
        }
      );

      return parseWorkflowDetailPayload(payload);
    },
    async getWorkflowRun(input) {
      const payload = await requestJson(
        `workflows/${encodeURIComponent(input.workflowId)}/runs/${encodeURIComponent(input.runId)}`,
        {
          identity: input.identity,
          ...(input.fields && input.fields.length > 0
            ? {
                searchParams: {
                  fields: input.fields.join(",")
                }
              }
            : {})
        }
      );

      return parseWorkflowRunPayload(input.workflowId, input.runId, payload);
    },
    async executeWorkflow(input) {
      const workflowPath = `workflows/${encodeURIComponent(input.workflowId)}`;

      await requestVoid(`${workflowPath}/create-run`, {
        identity: input.identity,
        method: "POST",
        body: {
          resourceId: input.identity.userId
        },
        searchParams: {
          runId: input.runId
        }
      });

      await requestWorkflowStream(`${workflowPath}/stream`, {
        identity: input.identity,
        method: "POST",
        body: {
          resourceId: input.identity.userId,
          inputData: input.input,
          closeOnSuspend: true
        },
        searchParams: {
          runId: input.runId
        }
      });

      return this.getWorkflowRun({
        identity: input.identity,
        workflowId: input.workflowId,
        runId: input.runId,
        fields: ["result", "error", "steps", "payload"]
      });
    },
    async checkConnectivity(input) {
      const resolvedTarget = this.resolveTarget(input.target);
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
      const probeUrl = resolveRuntimeUrl(baseUrl, resolvedTarget.path);

      try {
        const response = await fetchImpl(probeUrl, {
          method: "GET",
          headers: buildRuntimeHeaders(input.identity, runtimeToken),
          signal: controller.signal
        });

        if (response.status === 401 || response.status === 403) {
          throw createAiGatewayError(
            "RUNTIME_UNAUTHORIZED",
            "Mastra runtime rejected the controlled identity or credential.",
            false
          );
        }

        if (response.status === 404) {
          throw createAiGatewayError(
            "RUNTIME_TARGET_NOT_FOUND",
            "Mastra target mapping is valid locally but the runtime target does not exist.",
            false
          );
        }

        if (!response.ok) {
          throw createAiGatewayError(
            "RUNTIME_BAD_RESPONSE",
            `Mastra runtime connectivity probe returned HTTP ${response.status}.`,
            response.status >= 500
          );
        }

        return {
          checkedAt: new Date().toISOString(),
          runtime: {
            baseUrl,
            reachable: true,
            statusCode: response.status
          },
          auth: {
            mode: resolveAuthMode(runtimeToken),
            forwardedUserId: input.identity.userId,
            ...(input.identity.role === undefined
              ? {}
              : { forwardedRole: input.identity.role }),
            verified: true
          },
          target: {
            ...resolvedTarget,
            reachable: true,
            statusCode: response.status
          }
        };
      } catch (error) {
        throw normalizeAiGatewayError(error);
      } finally {
        clearTimeout(timeoutId);
      }
    }
  };
}

export function normalizeAiGatewayError(error: unknown): AiGatewayError {
  if (isAiGatewayError(error)) {
    return error;
  }

  if (isAbortError(error)) {
    return createAiGatewayError(
      "RUNTIME_TIMEOUT",
      "Mastra runtime connectivity probe timed out.",
      true
    );
  }

  return createAiGatewayError(
    "RUNTIME_UNKNOWN_ERROR",
    error instanceof Error ? error.message : String(error),
    true
  );
}

export function normalizeMastraWorkflowStatus(status: string): RunStatus {
  switch (status.trim().toLowerCase()) {
    case "pending":
      return "pending";
    case "running":
      return "running";
    case "waiting":
    case "waiting_input":
    case "paused":
    case "suspended":
      return "waiting_input";
    case "success":
    case "completed":
      return "completed";
    case "canceled":
    case "cancelled":
      return "cancelled";
    case "failed":
    case "bailed":
    case "tripwire":
      return "failed";
    default:
      return runStatusSchema.enum.running;
  }
}

function buildRuntimeHeaders(
  identity: MastraGatewayIdentity,
  runtimeToken?: string,
  withJsonBody = false,
  accept = "application/json"
): Headers {
  const headers = new Headers({
    accept,
    "x-mastra-user-id": identity.userId,
    "x-mastra-user-role": identity.role ?? "user"
  });

  if (withJsonBody) {
    headers.set("content-type", "application/json");
  }

  if (runtimeToken !== undefined && runtimeToken.trim() !== "") {
    headers.set("authorization", `Bearer ${runtimeToken}`);
  }

  return headers;
}

function resolveAuthMode(runtimeToken?: string): MastraGatewayAuthMode {
  if (runtimeToken === undefined || runtimeToken.trim() === "") {
    return "user-header";
  }

  return "user-header+runtime-token";
}

function applyApiPrefix(baseUrl: string, apiPrefix: string): string {
  if (apiPrefix.trim() === "") {
    return baseUrl;
  }

  const normalizedPrefix = normalizePathSegment(apiPrefix);

  if (normalizedPrefix === "") {
    return baseUrl;
  }

  return `${baseUrl.replace(/\/+$/u, "")}/${normalizedPrefix}`;
}

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
}

function resolveRuntimeUrl(baseUrl: string, path: string): URL {
  return new URL(stripLeadingSlash(path), normalizeBaseUrl(baseUrl));
}

async function readJsonResponse(response: Response, requestUrl: URL): Promise<unknown> {
  const contentType = response.headers.get("content-type") ?? "";
  const rawText = await response.text();

  if (!contentType.toLowerCase().includes("application/json")) {
    throw createAiGatewayError(
      "RUNTIME_BAD_RESPONSE",
      `Mastra runtime returned non-JSON content for ${requestUrl.toString()}: ${previewBody(rawText)}`,
      false
    );
  }

  try {
    return JSON.parse(rawText) as unknown;
  } catch {
    throw createAiGatewayError(
      "RUNTIME_BAD_RESPONSE",
      `Mastra runtime returned invalid JSON for ${requestUrl.toString()}: ${previewBody(rawText)}`,
      false
    );
  }
}

async function drainResponse(response: Response) {
  await response.text();
}

function ensureSuccessfulRuntimeResponse(
  response: Response,
  input: {
    operation: string;
    notFoundMessage: string;
  }
) {
  if (response.status === 401 || response.status === 403) {
    throw createAiGatewayError(
      "RUNTIME_UNAUTHORIZED",
      "Mastra runtime rejected the controlled identity or credential.",
      false
    );
  }

  if (response.status === 404) {
    throw createAiGatewayError(
      "RUNTIME_TARGET_NOT_FOUND",
      input.notFoundMessage,
      false
    );
  }

  if (!response.ok) {
    throw createAiGatewayError(
      "RUNTIME_BAD_RESPONSE",
      `Mastra runtime request failed for ${input.operation} with HTTP ${response.status}.`,
      response.status >= 500
    );
  }
}

function createAiGatewayError(
  code: AiGatewayErrorCode,
  message: string,
  retryable: boolean
): AiGatewayError {
  return {
    code,
    message,
    retryable
  };
}

function isAbortError(error: unknown): boolean {
  return error instanceof Error && error.name === "AbortError";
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

function parseListedAgents(payload: unknown): MastraListedAgent[] {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw createAiGatewayError(
      "RUNTIME_BAD_RESPONSE",
      "Mastra runtime agent list payload is not a JSON object map.",
      false
    );
  }

  const agents: MastraListedAgent[] = [];

  for (const [agentId, rawValue] of Object.entries(payload)) {
    if (!rawValue || typeof rawValue !== "object" || Array.isArray(rawValue)) {
      continue;
    }

    const candidate = rawValue as Record<string, unknown>;
    const normalizedId = agentId.trim();

    if (normalizedId === "") {
      continue;
    }

    const name = readNonEmptyString(candidate.name) ?? normalizedId;
    const description = readAgentDescription(candidate);
    const provider = readAgentProvider(candidate);
    const status = readAgentStatus(candidate.status);

    agents.push({
      id: normalizedId,
      name,
      description,
      ...(provider === undefined ? {} : { provider }),
      ...(status === undefined ? {} : { status })
    });
  }

  return agents;
}

function parseListedWorkflows(payload: unknown): RuntimeTargetCandidate[] {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw createAiGatewayError(
      "RUNTIME_BAD_RESPONSE",
      "Mastra runtime workflow list payload is not a JSON object map.",
      false
    );
  }

  const workflows: RuntimeTargetCandidate[] = [];

  for (const [workflowId, rawValue] of Object.entries(payload)) {
    const detail = parseWorkflowDetailPayload(rawValue, false);

    workflows.push({
      targetType: "workflow",
      targetId: workflowId,
      runtimeName: detail.name,
      runtimeDescription: detail.description,
      inputSchema: detail.inputSchema,
      outputSchema: detail.outputSchema,
      stepGraph: detail.stepGraph,
      suspendable: hasSuspendableStep(detail),
      resumable: hasResumableStep(detail),
      source: "mastra"
    });
  }

  return workflows;
}

function parseWorkflowDetailPayload(
  payload: unknown,
  throwOnInvalid = true
): RuntimeWorkflowDetail {
  const result = runtimeWorkflowDetailSchema.safeParse(payload);

  if (result.success) {
    return result.data;
  }

  if (throwOnInvalid) {
    throw createAiGatewayError(
      "RUNTIME_BAD_RESPONSE",
      "Mastra runtime workflow detail payload is invalid.",
      false
    );
  }

  return {
    stepGraph: [],
    steps: {},
    allSteps: {}
  };
}

function parseWorkflowRunPayload(
  workflowId: string,
  runId: string,
  payload: unknown
): MastraWorkflowRun {
  const record = isPlainObject(payload) ? payload : {};
  const rawStatus =
    readFirstNonEmptyString(
      record.status,
      record.state,
      isPlainObject(record.payload) ? record.payload.status : undefined,
      isPlainObject(record.payload) ? record.payload.state : undefined
    ) ?? "running";
  const result = record.result ?? (isPlainObject(record.payload) ? record.payload.result : null);
  const error = record.error ?? (isPlainObject(record.payload) ? record.payload.error : null);
  const steps = record.steps ?? (isPlainObject(record.payload) ? record.payload.steps : null);
  const normalizedStatus = normalizeMastraWorkflowStatus(rawStatus);

  return {
    workflowId,
    runId,
    rawStatus,
    status: normalizedStatus,
    result,
    error,
    steps,
    payload,
    summary: deriveWorkflowRunSummary(result, steps, normalizedStatus),
    errorMessage: deriveWorkflowRunErrorMessage(error)
  };
}

function deriveWorkflowRunSummary(
  result: unknown,
  steps: unknown,
  status: RunStatus
): string | null {
  if (typeof result === "string" && result.trim() !== "") {
    return result.trim().slice(0, 280);
  }

  if (isPlainObject(result)) {
    const textCandidate = readFirstNonEmptyString(
      result.summary,
      result.message,
      result.text,
      result.output
    );

    if (textCandidate !== undefined) {
      return textCandidate.slice(0, 280);
    }
  }

  if (Array.isArray(steps) && steps.length > 0) {
    return `运行已返回 ${steps.length} 条步骤结果。`;
  }

  if (isPlainObject(steps)) {
    const stepCount = Object.keys(steps).length;

    if (stepCount > 0) {
      return `运行已返回 ${stepCount} 个步骤摘要。`;
    }
  }

  switch (status) {
    case "waiting_input":
      return "运行等待补充输入。";
    case "completed":
      return "运行已完成。";
    case "failed":
      return "运行失败。";
    case "cancelled":
      return "运行已取消。";
    case "pending":
      return "运行已创建，等待执行。";
    case "running":
    default:
      return "运行进行中。";
  }
}

function deriveWorkflowRunErrorMessage(error: unknown): string | null {
  if (typeof error === "string" && error.trim() !== "") {
    return error.trim();
  }

  if (isPlainObject(error)) {
    return (
      readFirstNonEmptyString(error.message, error.error, error.summary, error.code) ?? null
    );
  }

  return null;
}

function hasSuspendableStep(detail: RuntimeWorkflowDetail): boolean {
  return Object.values(detail.steps).some(
    (step) => runtimeWorkflowStepSchema.safeParse(step).success && step.suspendSchema !== undefined
  );
}

function hasResumableStep(detail: RuntimeWorkflowDetail): boolean {
  return Object.values(detail.steps).some(
    (step) => runtimeWorkflowStepSchema.safeParse(step).success && step.resumeSchema !== undefined
  );
}

function readNonEmptyString(value: unknown): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }

  const trimmed = value.trim();

  return trimmed === "" ? undefined : trimmed;
}

function readFirstNonEmptyString(...values: unknown[]): string | undefined {
  for (const value of values) {
    const normalized = readNonEmptyString(value);

    if (normalized !== undefined) {
      return normalized;
    }
  }

  return undefined;
}

function readAgentDescription(candidate: Record<string, unknown>): string {
  const directDescription = readNonEmptyString(candidate.description);

  if (directDescription !== undefined) {
    return directDescription;
  }

  const instructions = candidate.instructions;

  if (typeof instructions === "string") {
    return instructions.trim() || "由 Mastra Runtime 提供的 Agent。";
  }

  if (Array.isArray(instructions)) {
    for (const value of instructions) {
      const instruction = readNonEmptyString(value);

      if (instruction !== undefined) {
        return instruction;
      }
    }
  }

  return "由 Mastra Runtime 提供的 Agent。";
}

function readAgentProvider(
  candidate: Record<string, unknown>
): string | undefined {
  const directProvider = readNonEmptyString(candidate.provider);

  if (directProvider !== undefined) {
    return directProvider;
  }

  const modelList = candidate.modelList;

  if (!Array.isArray(modelList)) {
    return undefined;
  }

  for (const entry of modelList) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
      continue;
    }

    const model = (entry as Record<string, unknown>).model;

    if (!model || typeof model !== "object" || Array.isArray(model)) {
      continue;
    }

    const provider = readNonEmptyString((model as Record<string, unknown>).provider);

    if (provider !== undefined) {
      return provider;
    }
  }

  return undefined;
}

function readAgentStatus(value: unknown): MastraListedAgentStatus | undefined {
  if (value === "archived" || value === "draft" || value === "published") {
    return value;
  }

  return undefined;
}

function previewBody(value: string) {
  return value.replace(/\s+/gu, " ").slice(0, 160);
}

function stripLeadingSlash(value: string) {
  return value.replace(/^\/+/u, "");
}

function normalizePathSegment(value: string) {
  return value.trim().replace(/^\/+/u, "").replace(/\/+$/u, "");
}

function isPlainObject(value: unknown): value is Record<string, any> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
