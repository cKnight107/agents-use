import type { AgentEntry, Artifact, Run } from "@agents-use/shared";

const sharedInputSchema = {
  type: "object",
  properties: {
    goal: { type: "string" },
    outputFormat: { type: "string" },
    references: { type: "array" }
  }
} as const;

const sharedArtifactSchema = {
  supportedKinds: ["markdown", "table", "steps", "code"]
} as const;

export const agentEntries: AgentEntry[] = [
  {
    id: "agent-entry-research-copilot",
    key: "research-copilot",
    name: "Research Co-pilot",
    description: "为研究、方案与产品调研场景生成结构化摘要、行动建议和参考表格。",
    category: "研究与策略",
    status: "active",
    targetType: "workflow",
    targetId: "workflow.research.v1",
    inputSchema: sharedInputSchema,
    artifactSchema: sharedArtifactSchema,
    detailConfig: {
      mode: "form",
      summary: "通过结构化输入生成研究结果。",
      submitLabel: "开始研究",
      highlights: ["表单输入", "一次性提交"]
    },
    sortOrder: 10
  },
  {
    id: "agent-entry-weather-agent",
    key: "weather-agent",
    name: "Weather Agent",
    description: "通过自然语言查询实时天气、体感、降雨和出行建议。",
    category: "工具助手",
    status: "active",
    targetType: "agent",
    targetId: "weather-agent",
    inputSchema: {},
    artifactSchema: sharedArtifactSchema,
    detailConfig: {
      mode: "chat",
      summary: "详情页直接进入聊天，适合连续追问天气变化。",
      composerPlaceholder: "例如：上海今天会下雨吗？",
      welcomeMessage: "你好，我可以帮你查询城市天气、气温和降雨趋势。",
      suggestedPrompts: ["上海今天会下雨吗？", "帮我看北京周末天气"],
      highlights: ["多轮对话", "自然语言输入"]
    },
    sortOrder: 15
  },
  {
    id: "agent-entry-launch-planner",
    key: "launch-planner",
    name: "Launch Planner",
    description: "整理发布计划、里程碑与风险项，适合活动、版本和上线准备。",
    category: "运营与交付",
    status: "active",
    targetType: "agent",
    targetId: "agent.launch.v1",
    inputSchema: sharedInputSchema,
    artifactSchema: sharedArtifactSchema,
    detailConfig: {
      mode: "hybrid",
      summary: "既支持结构化参数，也支持先聊天澄清需求。",
      submitLabel: "生成发布计划",
      composerPlaceholder: "先告诉我这次发布的目标",
      suggestedPrompts: ["这是一次 iOS 大版本发布", "帮我梳理里程碑和风险"],
      highlights: ["表单 + 聊天", "先澄清再执行"]
    },
    sortOrder: 20
  },
  {
    id: "agent-entry-admin-auditor",
    key: "admin-auditor",
    name: "Admin Auditor",
    description: "检查后台配置项、Entry 映射关系和页面壳一致性，输出修正建议。",
    category: "后台治理",
    status: "draft",
    targetType: "workflow",
    targetId: "workflow.admin-audit.v1",
    inputSchema: sharedInputSchema,
    artifactSchema: sharedArtifactSchema,
    detailConfig: {
      mode: "form",
      summary: "后台治理任务默认使用结构化提交。",
      submitLabel: "开始检查",
      highlights: ["结构化输入", "管理视角"]
    },
    sortOrder: 30
  }
];

export const runs: Run[] = [
  {
    id: "run_research_20260401_01",
    agentEntryId: "agent-entry-research-copilot",
    userId: "user-001",
    status: "running",
    summary: "正在整理产品壳结构、路由映射与运行页布局建议。",
    resultText: null,
    mastraThreadId: null,
    mastraRunId: null,
    startedAt: "2026-04-01T10:12:00+08:00",
    completedAt: null,
    errorCode: null
  },
  {
    id: "run_launch_20260401_02",
    agentEntryId: "agent-entry-launch-planner",
    userId: "user-001",
    status: "completed",
    summary: "已输出发布任务清单与节奏建议。",
    resultText: "版本发布建议已准备完成。",
    mastraThreadId: null,
    mastraRunId: null,
    startedAt: "2026-04-01T09:18:00+08:00",
    completedAt: "2026-04-01T09:26:00+08:00",
    errorCode: null
  },
  {
    id: "run_admin_20260401_03",
    agentEntryId: "agent-entry-admin-auditor",
    userId: "user-001",
    status: "failed",
    summary: "后台映射检查中断。",
    resultText: null,
    mastraThreadId: null,
    mastraRunId: null,
    startedAt: "2026-04-01T08:41:00+08:00",
    completedAt: "2026-04-01T08:44:00+08:00",
    errorCode: "RUNTIME_UNAVAILABLE"
  }
];

export const artifacts: Artifact[] = [
  {
    id: "artifact-outline-01",
    runId: "run_research_20260401_01",
    kind: "markdown",
    title: "首页与路由骨架提纲",
    payload: {
      sections: ["Agent 广场", "详情页", "运行页", "历史页", "后台页"]
    },
    order: 0
  },
  {
    id: "artifact-table-01",
    runId: "run_research_20260401_01",
    kind: "table",
    title: "路由与落位对照表",
    payload: {
      rows: [
        ["/agents", "广场"],
        ["/agents/:id", "详情"],
        ["/runs/:id", "工作台"],
        ["/history", "历史"],
        ["/admin/agent-entries", "后台"]
      ]
    },
    order: 1
  }
];

export const primaryAgentEntry = agentEntries[0]!;
export const primaryRun = runs[0]!;

export function getAgentEntryByKey(key: string): AgentEntry | undefined {
  return agentEntries.find((entry) => entry.key === key);
}

export function getRunById(id: string): Run | undefined {
  return runs.find((run) => run.id === id);
}

export function getArtifactsByRunId(runId: string): Artifact[] {
  return artifacts.filter((artifact) => artifact.runId === runId);
}

export function getAgentEntryById(id: string): AgentEntry | undefined {
  return agentEntries.find((entry) => entry.id === id);
}

export function getRunAgentEntry(run: Run): AgentEntry | undefined {
  return getAgentEntryById(run.agentEntryId);
}

export function getHistoryRows(): Array<{
  run: Run;
  agentEntry: AgentEntry | undefined;
}> {
  return runs.map((run) => ({
    run,
    agentEntry: getAgentEntryById(run.agentEntryId)
  }));
}

export function getRunWorkspaceData(runId: string): {
  run: Run;
  agentEntry: AgentEntry;
  runArtifacts: Artifact[];
} | undefined {
  const historyRow = getHistoryRows().find((candidate) => candidate.run.id === runId);

  if (!historyRow || !historyRow.agentEntry) {
    return undefined;
  }

  return {
    run: historyRow.run,
    agentEntry: historyRow.agentEntry,
    runArtifacts: getArtifactsByRunId(historyRow.run.id)
  };
}
