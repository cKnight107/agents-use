import assert from "node:assert/strict";
import test from "node:test";

import {
  AgentEntriesApiError,
  loadAgentEntryDetail,
  loadAgentEntryList
} from "./agent-entries-api";

test("loadAgentEntryList 可以解析成功响应", async () => {
  const entries = await loadAgentEntryList({
    fetcher: async () => ({
      async json() {
        return {
          code: 0,
          msg: "ok",
          data: [
            {
              id: "agent-1",
              key: "research-copilot",
              name: "Research Co-pilot",
              description: "Research helper",
              category: "研究与策略",
              status: "active",
              sortOrder: 10
            }
          ]
        };
      }
    })
  });

  assert.equal(entries.length, 1);
  assert.equal(entries[0]?.key, "research-copilot");
});

test("loadAgentEntryList 在 API 返回业务错误时抛出标准异常", async () => {
  await assert.rejects(
    () =>
      loadAgentEntryList({
        fetcher: async () => ({
          async json() {
            return {
              code: 1,
              msg: "temporarily unavailable",
              data: {
                errorCode: "RUNTIME_BAD_RESPONSE"
              }
            };
          }
        })
      }),
    (error) =>
      error instanceof AgentEntriesApiError &&
      error.message === "temporarily unavailable"
  );
});

test("loadAgentEntryList 在响应结构非法时拒绝继续消费", async () => {
  await assert.rejects(
    () =>
      loadAgentEntryList({
        fetcher: async () => ({
          async json() {
            return {
              code: 0,
              msg: "ok",
              data: [
                {
                  id: "agent-1",
                  key: "draft-agent",
                  name: "Draft Agent",
                  description: "Draft helper",
                  category: "后台治理",
                  status: "draft",
                  sortOrder: 10
                }
              ]
            };
          }
        })
      }),
    (error) =>
      error instanceof AgentEntriesApiError &&
      error.message === "Agent 列表响应格式无效。"
  );
});

test("loadAgentEntryDetail 可以解析聊天型详情配置", async () => {
  const entry = await loadAgentEntryDetail({
    key: "weather-agent",
    fetcher: async () => ({
      status: 200,
      async json() {
        return {
          code: 0,
          msg: "ok",
          data: {
            id: "agent-weather",
            key: "weather-agent",
            name: "Weather Agent",
            description: "Weather helper",
            category: "工具助手",
            status: "active",
            targetType: "agent",
            targetId: "weather-agent",
            inputSchema: {},
            artifactSchema: {},
            detailConfig: {
              mode: "chat",
              welcomeMessage: "你好，我可以帮你查询天气。",
              suggestedPrompts: ["上海今天会下雨吗？"]
            },
            sortOrder: 10
          }
        };
      }
    })
  });

  assert.equal(entry.key, "weather-agent");
  assert.equal(entry.detailConfig.mode, "chat");
});

test("loadAgentEntryDetail 在业务错误时保留状态码", async () => {
  await assert.rejects(
    () =>
      loadAgentEntryDetail({
        key: "missing-agent",
        fetcher: async () => ({
          status: 404,
          async json() {
            return {
              code: 1,
              msg: "Requested agent entry was not found.",
              data: {
                errorCode: "AGENT_ENTRY_NOT_FOUND"
              }
            };
          }
        })
      }),
    (error) =>
      error instanceof AgentEntriesApiError &&
      error.message === "Requested agent entry was not found." &&
      error.statusCode === 404
  );
});
