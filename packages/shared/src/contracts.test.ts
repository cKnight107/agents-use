import assert from "node:assert/strict";
import test from "node:test";

import {
  agentDetailConfigSchema,
  agentEntryListItemSchema,
  agentEntrySchema,
  aiGatewayErrorSchema,
  artifactInputSchema,
  artifactSchema,
  createApiResponseSchema,
  createErrorResponse,
  createSuccessResponse,
  isKnownArtifactKind,
  mastraConnectivityCheckSchema,
  mastraTargetSchema,
  normalizedRunEventSchema,
  runtimeChatSessionSchema,
  runSchema
} from "./contracts";

test("agentEntrySchema 应接受最小合法对象", () => {
  const result = agentEntrySchema.parse({
    id: "agent-entry-1",
    key: "code-review",
    name: "Code Review",
    description: "Review code changes",
    category: "engineering",
    status: "active",
    targetType: "agent",
    targetId: "review-agent",
    inputSchema: {
      type: "object"
    },
    artifactSchema: {
      type: "array"
    },
    detailConfig: {
      mode: "form"
    },
    sortOrder: 10
  });

  assert.equal(result.status, "active");
  assert.equal(result.targetType, "agent");
});

test("agentDetailConfigSchema 可以表达聊天型详情页配置", () => {
  const result = agentDetailConfigSchema.parse({
    mode: "chat",
    summary: "适合连续追问天气变化。",
    composerPlaceholder: "输入城市和时间范围",
    welcomeMessage: "你好，我可以帮你查询天气。",
    suggestedPrompts: ["上海今天会下雨吗？", "帮我看北京周末气温"],
    highlights: ["支持追问", "适合自然语言输入"]
  });

  assert.equal(result.mode, "chat");
  assert.equal(result.suggestedPrompts?.length, 2);
});

test("agentEntryListItemSchema 仅接受 active 状态的列表项", () => {
  const activeResult = agentEntryListItemSchema.safeParse({
    id: "agent-entry-1",
    key: "code-review",
    name: "Code Review",
    description: "Review code changes",
    category: "engineering",
    status: "active",
    sortOrder: 10
  });
  const draftResult = agentEntryListItemSchema.safeParse({
    id: "agent-entry-2",
    key: "draft-agent",
    name: "Draft Agent",
    description: "Draft entry",
    category: "engineering",
    status: "draft",
    sortOrder: 20
  });

  assert.equal(activeResult.success, true);
  assert.equal(draftResult.success, false);
});

test("runSchema 应拒绝非法状态", () => {
  const result = runSchema.safeParse({
    id: "run-1",
    agentEntryId: "agent-entry-1",
    userId: "user-1",
    status: "queued",
    summary: null,
    resultText: null,
    mastraThreadId: null,
    mastraRunId: null,
    startedAt: "2026-04-01T10:00:00.000Z",
    completedAt: null,
    errorCode: null
  });

  assert.equal(result.success, false);
});

test("artifactSchema 严格限制已知 kind", () => {
  const strictResult = artifactSchema.safeParse({
    id: "artifact-1",
    runId: "run-1",
    kind: "custom-card",
    title: "Custom",
    payload: {},
    order: 0
  });

  const inputResult = artifactInputSchema.safeParse({
    id: "artifact-1",
    runId: "run-1",
    kind: "custom-card",
    title: "Custom",
    payload: {},
    order: 0
  });

  assert.equal(strictResult.success, false);
  assert.equal(inputResult.success, true);
  assert.equal(isKnownArtifactKind("custom-card"), false);
  assert.equal(isKnownArtifactKind("markdown"), true);
});

test("ApiResponse schema 与构造函数保持一致", () => {
  const responseSchema = createApiResponseSchema(artifactInputSchema);
  const successResponse = createSuccessResponse({
    id: "artifact-1",
    runId: "run-1",
    kind: "markdown",
    title: "Result",
    payload: {},
    order: 0
  });
  const errorResponse = createErrorResponse("INVALID_INPUT", "payload invalid", {
    field: "kind"
  });

  assert.equal(responseSchema.safeParse(successResponse).success, true);
  assert.equal(responseSchema.safeParse(errorResponse).success, true);
  assert.equal(successResponse.code, 0);
  assert.equal(successResponse.msg, "ok");
  assert.equal(errorResponse.code, 1);
  assert.equal(errorResponse.msg, "payload invalid");
  assert.deepEqual(errorResponse.data, {
    errorCode: "INVALID_INPUT",
    details: {
      field: "kind"
    }
  });
});

test("Mastra Gateway 共享契约可表达最小目标与连通性结果", () => {
  const target = mastraTargetSchema.parse({
    targetType: "workflow",
    targetId: "weekly-report"
  });
  const connectivity = mastraConnectivityCheckSchema.parse({
    checkedAt: "2026-04-01T10:00:00.000Z",
    runtime: {
      baseUrl: "http://127.0.0.1:4111",
      reachable: true,
      statusCode: 200
    },
    auth: {
      mode: "user-header+runtime-token",
      forwardedUserId: "user-1",
      forwardedRole: "admin",
      verified: true
    },
    target: {
      targetType: "workflow",
      targetId: "weekly-report",
      path: "/api/workflows/weekly-report",
      reachable: true,
      statusCode: 200
    }
  });

  assert.equal(target.targetType, "workflow");
  assert.equal(connectivity.auth.verified, true);
  assert.equal(connectivity.target.path, "/api/workflows/weekly-report");
});

test("AiGatewayError schema 限制标准化错误码集合", () => {
  const result = aiGatewayErrorSchema.safeParse({
    code: "RUNTIME_TIMEOUT",
    message: "Runtime probe timed out.",
    retryable: true
  });
  const invalidResult = aiGatewayErrorSchema.safeParse({
    code: "SOMETHING_ELSE",
    message: "invalid",
    retryable: false
  });

  assert.equal(result.success, true);
  assert.equal(invalidResult.success, false);
});

test("runtimeChatSessionSchema 应接受最小合法聊天会话描述", () => {
  const session = runtimeChatSessionSchema.parse({
    authMode: "jwt",
    accessToken: "token-value",
    expiresAt: "2026-04-02T10:00:00.000Z",
    resourceId: "user-123",
    runtimeBaseUrl: "http://127.0.0.1:4111",
    apiBasePath: "/api",
    agentId: "weather-agent",
    streamPath: "/api/agents/weather-agent/stream",
    generatePath: "/api/agents/weather-agent/generate",
    createThreadPath: "/api/memory/threads?agentId=weather-agent"
  });

  assert.equal(session.authMode, "jwt");
  assert.equal(session.agentId, "weather-agent");
});

test("normalizedRunEventSchema 可以表达流式消息和产物事件", () => {
  const messageEvent = normalizedRunEventSchema.parse({
    type: "message",
    role: "assistant",
    text: "上海今天多云",
    delta: "多云"
  });
  const artifactEvent = normalizedRunEventSchema.parse({
    type: "artifact",
    kind: "table",
    title: "天气摘要表",
    payload: {
      rows: 1
    }
  });

  assert.equal(messageEvent.type, "message");
  assert.equal(artifactEvent.type, "artifact");
});
