import assert from "node:assert/strict";
import test from "node:test";

import {
  getAgentEntryByKey,
  getArtifactsByRunId,
  getHistoryRows,
  getRunAgentEntry,
  getRunById,
  primaryAgentEntry,
  primaryRun
} from "./mock-data";

test("主假数据可被稳定读取", () => {
  assert.equal(primaryAgentEntry.key, "research-copilot");
  assert.equal(primaryRun.id, "run_research_20260401_01");
});

test("可以按 key 和 runId 解析关联数据", () => {
  const agentEntry = getAgentEntryByKey("launch-planner");
  const run = getRunById("run_launch_20260401_02");

  assert.ok(agentEntry);
  assert.ok(run);
  assert.equal(agentEntry?.name, "Launch Planner");
  assert.equal(getRunAgentEntry(run!)?.id, agentEntry?.id);
});

test("运行 Artifact 与历史摘要能产出页面所需数据", () => {
  const historyRows = getHistoryRows();
  const runArtifacts = getArtifactsByRunId(primaryRun.id);

  assert.equal(historyRows.length, 3);
  assert.equal(runArtifacts.length, 2);
  assert.equal(runArtifacts[0]?.title, "首页与路由骨架提纲");
});
