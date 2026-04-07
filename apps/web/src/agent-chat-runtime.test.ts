import assert from "node:assert/strict";
import test from "node:test";

import {
  extractArtifacts,
  extractAssistantText,
  requestRuntimeChatSession,
  streamRuntimeAgentResponse
} from "./agent-chat-runtime";

test("requestRuntimeChatSession 可以解析受控 Runtime 会话", async () => {
  const session = await requestRuntimeChatSession({
    agentId: "weather-agent",
    fetcher: async () => ({
      status: 200,
      async json() {
        return {
          code: 0,
          msg: "ok",
          data: {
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
          }
        };
      }
    })
  });

  assert.equal(session.authMode, "jwt");
  assert.equal(session.agentId, "weather-agent");
  assert.equal(session.resourceId, "user-123");
});

test("streamRuntimeAgentResponse 可以消费 Runtime SSE 并归一化结果", async () => {
  const result = await streamRuntimeAgentResponse({
    session: {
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
    },
    threadId: "thread-123",
    message: "上海今天什么天气？",
    fetcher: async () =>
      new Response(
        new ReadableStream({
          start(controller) {
            controller.enqueue(
              new TextEncoder().encode(
                'event: text-delta\ndata: {"type":"text-delta","text":"上海今天"}\n\n'
              )
            );
            controller.enqueue(
              new TextEncoder().encode(
                'event: text-delta\ndata: {"type":"text-delta","text":"多云。"}\n\n'
              )
            );
            controller.enqueue(
              new TextEncoder().encode(
                'event: artifact\ndata: {"type":"artifact","kind":"table","title":"天气摘要表","payload":{"rows":1}}\n\n'
              )
            );
            controller.enqueue(new TextEncoder().encode("event: done\ndata: [DONE]\n\n"));
            controller.close();
          }
        }),
        {
          status: 200,
          headers: {
            "content-type": "text/event-stream"
          }
        }
      )
  });

  assert.equal(result.assistantText, "上海今天多云。");
  assert.deepEqual(result.artifacts, [
    {
      kind: "table",
      title: "天气摘要表"
    }
  ]);
  assert.equal(result.events.at(-1)?.type, "done");
});

test("extractAssistantText 可以从 messages 列表提取最终 assistant 文本", () => {
  const text = extractAssistantText({
    messages: [
      {
        role: "user",
        content: "帮我看看上海天气"
      },
      {
        role: "assistant",
        content: [
          {
            type: "text",
            text: "上海今天多云，"
          },
          {
            type: "text",
            text: "最高气温 24 度。"
          }
        ]
      }
    ]
  });

  assert.equal(text, "上海今天多云，\n最高气温 24 度。");
});

test("extractArtifacts 会对未知结构做宽松归一化", () => {
  const artifacts = extractArtifacts({
    artifacts: [
      {
        kind: "table",
        title: "天气摘要表"
      },
      {
        foo: "bar"
      }
    ]
  });

  assert.deepEqual(artifacts, [
    {
      kind: "table",
      title: "天气摘要表"
    },
    {
      kind: "unknown",
      title: "Artifact (unknown)"
    }
  ]);
});
