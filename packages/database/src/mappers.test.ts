import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { mapArtifactKindFromDatabase, mapArtifactKindToDatabase, mapArtifactRecord } from "./mappers";

describe("artifact kind mapping", () => {
  it("在共享契约与 Prisma 枚举之间保持双向映射", () => {
    assert.equal(mapArtifactKindToDatabase("file-list"), "file_list");
    assert.equal(mapArtifactKindToDatabase("task-result"), "task_result");
    assert.equal(mapArtifactKindFromDatabase("file_list"), "file-list");
    assert.equal(mapArtifactKindFromDatabase("task_result"), "task-result");
  });

  it("将 Prisma Artifact 记录映射为共享契约结构", () => {
    const artifact = mapArtifactRecord({
      id: "artifact-1",
      runId: "run-1",
      kind: "task_result",
      title: "结果卡片",
      payload: {
        ok: true
      },
      order: 2,
      createdAt: new Date("2026-04-01T08:00:00.000Z"),
      updatedAt: new Date("2026-04-01T08:00:00.000Z")
    });

    assert.deepEqual(artifact, {
      id: "artifact-1",
      runId: "run-1",
      kind: "task-result",
      title: "结果卡片",
      payload: {
        ok: true
      },
      order: 2
    });
  });
});
