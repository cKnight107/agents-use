import assert from "node:assert/strict";
import test from "node:test";

import type { AgentEntry, ArtifactInput } from "@agents-use/shared";

import { resolveArtifactRendererKey } from "./workflow-artifact-renderers";

function createEntry(overrides: Partial<AgentEntry>): AgentEntry {
  return {
    id: "entry-1",
    key: "workflow-weather",
    name: "天气工作流",
    description: "desc",
    category: "Workflow",
    status: "active",
    targetType: "workflow",
    targetId: "weather-workflow",
    inputSchema: {},
    artifactSchema: {},
    detailConfig: {
      mode: "form"
    },
    sortOrder: 1,
    ...overrides
  };
}

function createArtifact(overrides: Partial<ArtifactInput>): ArtifactInput {
  return {
    id: "artifact-1",
    runId: "run-1",
    kind: "task-result",
    title: "Workflow 结果",
    payload: {},
    order: 0,
    ...overrides
  };
}

test("lesson-prep 的 task-result 命中专属渲染器", () => {
  const key = resolveArtifactRendererKey({
    agentEntry: createEntry({
      key: "lesson-prep",
      targetId: "lesson-prep-workflow"
    }),
    artifact: createArtifact({
      payload: {
        result: {
          summary: "已生成备课结论"
        }
      }
    })
  });

  assert.equal(key, "lesson-prep-result");
});

test("天气 workflow 的结果命中天气视图", () => {
  const key = resolveArtifactRendererKey({
    agentEntry: createEntry({ key: "workflow-weather" }),
    artifact: createArtifact({
      payload: {
        result: {
          summary: "上海今日多云"
        }
      }
    })
  });

  assert.equal(key, "weather-result");
});

test("steps artifact 走步骤轨迹渲染器", () => {
  const key = resolveArtifactRendererKey({
    agentEntry: createEntry({ key: "workflow-branch-demo" }),
    artifact: createArtifact({
      kind: "steps",
      payload: {
        steps: [{ id: "step-1", status: "completed" }]
      }
    })
  });

  assert.equal(key, "steps");
});

test("未知 workflow 结果回退到通用 task-result", () => {
  const key = resolveArtifactRendererKey({
    agentEntry: createEntry({
      key: "workflow-branch-demo",
      targetId: "branch-output-example"
    }),
    artifact: createArtifact({
      payload: {
        result: {
          value: 12
        }
      }
    })
  });

  assert.equal(key, "task-result");
});
