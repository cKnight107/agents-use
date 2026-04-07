import type {
  AgentDetailConfig,
  AgentEntry,
  RuntimeTargetCandidate
} from "@agents-use/shared";
import {
  createMastraGateway,
  type MastraGateway,
  type MastraGatewayIdentity,
  type MastraListedAgent
} from "@agents-use/ai-sdk";
import {
  mergeRuntimeSchemaWithOverlay,
  toRuntimeSchemaRecord
} from "@agents-use/shared";
import {
  createPrismaProductDomainRepository,
  type CreateAgentEntryInput,
  ProductDomainRepository
} from "@agents-use/database";

import type { AuthRole } from "../../http/auth-placeholder";

export type AgentEntriesCatalogIdentity = {
  userId: string;
  role?: AuthRole;
};

export type AgentEntriesCatalog = {
  listEntries(identity?: AgentEntriesCatalogIdentity): Promise<AgentEntry[]>;
  getEntryByKey(
    key: string,
    identity?: AgentEntriesCatalogIdentity
  ): Promise<AgentEntry | null>;
};

export type MastraBackedAgentEntriesCatalogOptions = {
  gateway?: MastraGateway;
  repository?: ProductDomainRepository;
  plazaIdentity?: AgentEntriesCatalogIdentity;
};

export function createMastraBackedAgentEntriesCatalog(
  options: MastraBackedAgentEntriesCatalogOptions = {}
): AgentEntriesCatalog {
  const gateway = options.gateway ?? createMastraGateway();
  const repository = options.repository ?? createPrismaProductDomainRepository();
  const plazaIdentity = options.plazaIdentity ?? {
    userId: process.env.AGENT_PLAZA_RUNTIME_USER_ID ?? "public-agent-plaza",
    role: "user"
  };

  return {
    async listEntries(identity) {
      const startedAt = Date.now();
      const effectiveIdentity = toMastraIdentity(identity ?? plazaIdentity);
      const productAgents = await syncMastraAgents(
        gateway,
        repository,
        effectiveIdentity
      );
      const productWorkflows = await syncMastraWorkflowEntries(
        gateway,
        repository,
        effectiveIdentity
      );
      const persistedEntries = await repository.listAgentEntries();
      const hydratedEntries = await Promise.all(
        persistedEntries.map((entry) => hydrateWorkflowEntry(entry, gateway, effectiveIdentity))
      );

      console.info("[agent-entries] synced agents from mastra", {
        agentCount: productAgents.length,
        workflowCount: productWorkflows.length,
        entryCount: hydratedEntries.length,
        durationMs: Date.now() - startedAt
      });

      return hydratedEntries;
    },
    async getEntryByKey(key, identity) {
      const effectiveIdentity = toMastraIdentity(identity ?? plazaIdentity);
      await syncMastraAgents(gateway, repository, effectiveIdentity);
      await syncMastraWorkflowEntries(gateway, repository, effectiveIdentity);
      const entry = await repository.findAgentEntryByKey(key);

      if (entry === null) {
        return null;
      }

      return hydrateWorkflowEntry(entry, gateway, effectiveIdentity);
    }
  };
}

async function syncMastraAgents(
  gateway: MastraGateway,
  repository: ProductDomainRepository,
  identity: MastraGatewayIdentity
) {
  const mastraAgents = await gateway.listAgents({
    identity
  });

  return Promise.all(
    mastraAgents.map(async (agent, index) => {
      const existingEntry = await repository.findAgentEntryByKey(agent.id);

      return repository.upsertAgentEntry(
        mapMastraAgentToAgentEntry(
          agent,
          index,
          existingEntry?.status,
          existingEntry?.detailConfig
        )
      );
    })
  );
}

export async function syncMastraWorkflowEntries(
  gateway: MastraGateway,
  repository: ProductDomainRepository,
  identity: MastraGatewayIdentity,
  workflowsInput?: RuntimeTargetCandidate[]
) {
  const [workflows, existingEntries] = await Promise.all([
    workflowsInput === undefined
      ? gateway.listWorkflows({
          identity
        })
      : Promise.resolve(workflowsInput),
    repository.listAgentEntries()
  ]);
  const existingWorkflowEntries = new Map(
    existingEntries
      .filter((entry) => entry.targetType === "workflow")
      .map((entry) => [entry.targetId, entry] as const)
  );

  return Promise.all(
    workflows.map(async (workflow, index) => {
      const existingEntry = existingWorkflowEntries.get(workflow.targetId);
      const mappedInput = mapMastraWorkflowToAgentEntry(
        workflow,
        index,
        existingEntry
      );

      if (existingEntry !== undefined) {
        return repository.updateAgentEntry({
          id: existingEntry.id,
          ...mappedInput
        });
      }

      return repository.upsertAgentEntry(mappedInput);
    })
  );
}

async function hydrateWorkflowEntry(
  entry: AgentEntry,
  gateway: MastraGateway,
  identity: MastraGatewayIdentity
): Promise<AgentEntry> {
  if (entry.targetType !== "workflow") {
    return entry;
  }

  const detail = await gateway.getWorkflowDetail({
    identity,
    workflowId: entry.targetId
  });
  const runtimeInputSchema = toRuntimeSchemaRecord(detail.inputSchema);

  return {
    ...entry,
    inputSchema: mergeRuntimeSchemaWithOverlay(
      runtimeInputSchema,
      entry.detailConfig.formSchema
    )
  };
}

function toMastraIdentity(identity: AgentEntriesCatalogIdentity): MastraGatewayIdentity {
  return identity.role === undefined
    ? { userId: identity.userId }
    : { userId: identity.userId, role: identity.role };
}

function mapMastraAgentToAgentEntry(
  agent: MastraListedAgent,
  index: number,
  existingStatus?: AgentEntry["status"],
  existingDetailConfig?: AgentDetailConfig
): CreateAgentEntryInput {
  return {
    key: agent.id,
    name: agent.name,
    description: agent.description,
    category: agent.provider ? `Mastra / ${agent.provider}` : "Mastra Agent",
    status: resolveAgentEntryStatus(existingStatus),
    targetType: "agent",
    targetId: agent.id,
    inputSchema: {},
    artifactSchema: {},
    detailConfig: resolveEffectiveDetailConfig(agent, existingDetailConfig),
    sortOrder: (index + 1) * 10
  };
}

function resolveAgentEntryStatus(
  existingStatus?: AgentEntry["status"]
): AgentEntry["status"] {
  return existingStatus ?? "inactive";
}

function resolveDetailConfig(agent: MastraListedAgent): AgentDetailConfig {
  if (agent.id === "weather-agent") {
    return {
      mode: "chat",
      summary: "天气类 Agent 适合连续追问，详情页直接进入聊天工作区。",
      composerPlaceholder: "例如：上海今天会下雨吗？明天温度如何？",
      welcomeMessage: "你好，我可以帮你查询城市天气、体感和降雨趋势。",
      suggestedPrompts: [
        "上海今天会下雨吗？",
        "帮我看北京周末天气",
        "深圳现在适合跑步吗？"
      ],
      highlights: ["多轮追问", "自然语言输入", "即时开始会话"]
    };
  }

  return {
    mode: "form",
    summary: "默认使用结构化输入表单，适合一次性提交明确参数。",
    submitLabel: "开始执行",
    highlights: ["结构化输入", "提交前校验"]
  };
}

function resolveEffectiveDetailConfig(
  agent: MastraListedAgent,
  existingDetailConfig?: AgentDetailConfig
): AgentDetailConfig {
  const resolvedDetailConfig = resolveDetailConfig(agent);

  if (existingDetailConfig === undefined) {
    return resolvedDetailConfig;
  }

  // weather-agent 已从旧的默认表单模式切到聊天模式，需在同步时自动升级旧数据。
  if (agent.id === "weather-agent") {
    if (existingDetailConfig.mode !== "chat") {
      return resolvedDetailConfig;
    }

    return {
      ...resolvedDetailConfig,
      ...existingDetailConfig,
      mode: "chat"
    };
  }

  return existingDetailConfig;
}

function mapMastraWorkflowToAgentEntry(
  workflow: RuntimeTargetCandidate,
  index: number,
  existingEntry?: AgentEntry
): CreateAgentEntryInput {
  const recommended = workflowEntryRecommendations[workflow.targetId];

  return {
    key: existingEntry?.key ?? recommended?.key ?? workflow.targetId,
    name:
      existingEntry?.name ??
      workflow.runtimeName ??
      recommended?.name ??
      workflow.targetId,
    description:
      existingEntry?.description ??
      workflow.runtimeDescription ??
      recommended?.description ??
      "由 Mastra Runtime 提供的 Workflow。",
    category: existingEntry?.category ?? recommended?.category ?? "Mastra Workflow",
    status: existingEntry?.status ?? recommended?.status ?? "inactive",
    targetType: "workflow",
    targetId: workflow.targetId,
    inputSchema: toRuntimeSchemaRecord(workflow.inputSchema),
    artifactSchema: existingEntry?.artifactSchema ?? {},
    detailConfig: resolveWorkflowDetailConfig(workflow, existingEntry?.detailConfig),
    sortOrder: existingEntry?.sortOrder ?? 1000 + (index + 1) * 10
  };
}

function resolveWorkflowDetailConfig(
  workflow: RuntimeTargetCandidate,
  existingDetailConfig?: AgentDetailConfig
): AgentDetailConfig {
  const recommended = workflowEntryRecommendations[workflow.targetId];
  const fallbackMode: AgentDetailConfig["mode"] =
    recommended?.mode ?? (workflow.suspendable ? "hybrid" : "form");
  const defaultConfig: AgentDetailConfig = {
    mode: fallbackMode,
    summary:
      recommended?.summary ??
      workflow.runtimeDescription ??
      "使用结构化输入执行 Workflow。",
    submitLabel: fallbackMode === "hybrid" ? "开始执行" : "提交执行",
    highlights:
      fallbackMode === "hybrid"
        ? ["结构化输入", "支持等待态", "适合多阶段流程"]
        : ["结构化输入", "提交前校验"]
  };

  if (existingDetailConfig === undefined) {
    return defaultConfig;
  }

  return {
    ...defaultConfig,
    ...existingDetailConfig
  };
}

const workflowEntryRecommendations: Record<
  string,
  {
    category?: string;
    description?: string;
    key?: string;
    mode?: AgentDetailConfig["mode"];
    name?: string;
    status?: AgentEntry["status"];
    summary?: string;
  }
> = {
  "weather-workflow": {
    key: "workflow-weather",
    name: "天气工作流",
    category: "Mastra Workflow",
    mode: "form",
    summary: "输入城市后执行天气工作流，返回结构化结果摘要。"
  },
  "lesson-prep-workflow": {
    key: "lesson-prep",
    name: "初中数学备课",
    category: "教学辅助",
    mode: "form",
    summary: "上传题目上下文后生成备课所需结构化分析结果。"
  },
  "branch-output-example": {
    key: "workflow-branch-demo",
    name: "分支输出示例",
    category: "Workflow Demo",
    mode: "form"
  },
  "foreach-aggregate-example": {
    key: "workflow-foreach-demo",
    name: "聚合遍历示例",
    category: "Workflow Demo",
    mode: "form"
  },
  "himt-test-workflow": {
    key: "workflow-himt-demo",
    name: "等待输入示例",
    category: "Workflow Demo",
    mode: "hybrid",
    summary: "该工作流可能进入等待补充输入状态，产品侧会映射为 waiting_input。"
  }
};
