import assert from "node:assert/strict";
import test from "node:test";

import { getRunWorkspaceData } from "./mock-data";

test("工作台数据能聚合 run、agentEntry 与 artifacts", () => {
  const workspaceData = getRunWorkspaceData("run_research_20260401_01");

  assert.ok(workspaceData);
  assert.equal(workspaceData?.agentEntry.key, "research-copilot");
  assert.equal(workspaceData?.runArtifacts.length, 2);
});

test("不存在的 run 不返回工作台数据", () => {
  assert.equal(getRunWorkspaceData("run_missing"), undefined);
});
