import assert from "node:assert/strict";
import test from "node:test";

import { createRun, loadRunWorkspace, RunsApiError } from "./runs-api";

test("createRun 可以解析成功响应", async () => {
  const result = await createRun({
    agentEntryId: "entry-1",
    runInput: {
      city: "Shanghai"
    },
    fetcher: async () => ({
      status: 200,
      async json() {
        return {
          code: 0,
          msg: "ok",
          data: {
            runId: "run-123",
            status: "completed",
            redirectPath: "/runs/run-123"
          }
        };
      }
    })
  });

  assert.equal(result.runId, "run-123");
  assert.equal(result.redirectPath, "/runs/run-123");
});

test("createRun 在业务错误时抛出标准异常", async () => {
  await assert.rejects(
    () =>
      createRun({
        agentEntryId: "entry-1",
        runInput: {
          city: "Shanghai"
        },
        fetcher: async () => ({
          status: 400,
          async json() {
            return {
              code: 1,
              msg: "Workflow input does not match the runtime schema.",
              data: {
                errorCode: "INVALID_REQUEST"
              }
            };
          }
        })
      }),
    (error) =>
      error instanceof RunsApiError &&
      error.message === "Workflow input does not match the runtime schema." &&
      error.statusCode === 400
  );
});

test("loadRunWorkspace 可以解析工作台响应", async () => {
  const result = await loadRunWorkspace({
    runId: "run-123",
    fetcher: async () => ({
      status: 200,
      async json() {
        return {
          code: 0,
          msg: "ok",
          data: {
            run: {
              id: "run-123",
              agentEntryId: "entry-1",
              userId: "user-1",
              status: "completed",
              summary: "运行已完成",
              resultText: "{\"summary\":\"ok\"}",
              mastraThreadId: null,
              mastraRunId: "run-123",
              startedAt: "2026-04-02T10:00:00.000Z",
              completedAt: "2026-04-02T10:01:00.000Z",
              errorCode: null
            },
            agentEntry: {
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
            },
            artifacts: [
              {
                id: "artifact-1",
                runId: "run-123",
                kind: "task-result",
                title: "Workflow 结果",
                payload: {
                  summary: "ok"
                },
                order: 0
              }
            ]
          }
        };
      }
    })
  });

  assert.equal(result.run.id, "run-123");
  assert.equal(result.artifacts[0]?.kind, "task-result");
});
