import assert from "node:assert/strict";
import test from "node:test";

import {
  AdminApiError,
  loadAdminAgentEntries,
  loadWorkflowDetail,
  loadWorkflowTargets
} from "./admin-api";

test("loadAdminAgentEntries 可以解析后台列表", async () => {
  const entries = await loadAdminAgentEntries({
    fetcher: async () => ({
      status: 200,
      async json() {
        return {
          code: 0,
          msg: "ok",
          data: [
            {
              id: "entry-1",
              key: "workflow-weather",
              name: "天气工作流",
              description: "获取天气摘要",
              category: "工具助手",
              status: "active",
              targetType: "workflow",
              targetId: "weather-workflow",
              inputSchema: {
                type: "object"
              },
              artifactSchema: {},
              detailConfig: {
                mode: "form"
              },
              sortOrder: 10
            }
          ]
        };
      }
    })
  });

  assert.equal(entries[0]?.targetType, "workflow");
  assert.equal(entries[0]?.targetId, "weather-workflow");
});

test("loadWorkflowTargets 可以解析 workflow 目录响应", async () => {
  const targets = await loadWorkflowTargets({
    fetcher: async () => ({
      status: 200,
      async json() {
        return {
          code: 0,
          msg: "ok",
          data: [
            {
              targetType: "workflow",
              targetId: "himt-test-workflow",
              stepGraph: [{ type: "suspend" }],
              suspendable: true,
              resumable: true,
              source: "mastra"
            }
          ]
        };
      }
    })
  });

  assert.equal(targets[0]?.targetId, "himt-test-workflow");
  assert.equal(targets[0]?.suspendable, true);
});

test("loadWorkflowDetail 在业务错误时保留状态码", async () => {
  await assert.rejects(
    () =>
      loadWorkflowDetail({
        workflowId: "missing-workflow",
        fetcher: async () => ({
          status: 404,
          async json() {
            return {
              code: 1,
              msg: "Mastra target mapping is valid locally but the runtime target does not exist.",
              data: {
                errorCode: "RUNTIME_TARGET_NOT_FOUND"
              }
            };
          }
        })
      }),
    (error) =>
      error instanceof AdminApiError &&
      error.statusCode === 404 &&
      error.message.includes("Mastra target mapping")
  );
});
