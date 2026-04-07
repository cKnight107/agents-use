import { describe, expect, it } from "vitest";

import type { MastraGateway } from "@agents-use/ai-sdk";
import {
  ProductDomainRepository,
  type CreateAgentEntryInput,
  type ProductDomainDatabase
} from "@agents-use/database";

import { createMastraBackedAgentEntriesCatalog } from "./service";

describe("createMastraBackedAgentEntriesCatalog", () => {
  it("新同步的 Mastra agent 默认写为 inactive", async () => {
    const upsertedStatuses: string[] = [];
    const catalog = createMastraBackedAgentEntriesCatalog({
      gateway: createGatewayStub([
        {
          id: "research-assistant",
          name: "Research Assistant",
          description: "帮助生成研究摘要",
          status: "published"
        }
      ]),
      repository: createRepositoryStub({
        async findAgentEntryByKey() {
          return null;
        },
        async upsertAgentEntry(input) {
          upsertedStatuses.push(input.status);

          return {
            id: "agent-entry-1",
            ...input
          };
        }
      })
    });

    const entries = await catalog.listEntries();

    expect(upsertedStatuses).toEqual(["inactive"]);
    expect(entries).toHaveLength(1);
    expect(entries[0]?.status).toBe("inactive");
  });

  it("已存在的 agent 保留原有激活状态", async () => {
    const catalog = createMastraBackedAgentEntriesCatalog({
      gateway: createGatewayStub([
        {
          id: "research-assistant",
          name: "Research Assistant",
          description: "帮助生成研究摘要",
          status: "published"
        }
      ]),
      repository: createRepositoryStub({
        async findAgentEntryByKey() {
          return {
            id: "agent-entry-1",
            key: "research-assistant",
            name: "Research Assistant",
            description: "旧描述",
            category: "Mastra Agent",
            status: "active",
            targetType: "agent",
            targetId: "research-assistant",
            inputSchema: {},
            artifactSchema: {},
            detailConfig: {
              mode: "form"
            },
            sortOrder: 10
          };
        },
        async upsertAgentEntry(input) {
          return {
            id: "agent-entry-1",
            ...input
          };
        }
      })
    });

    const entries = await catalog.listEntries();

    expect(entries).toHaveLength(1);
    expect(entries[0]?.status).toBe("active");
  });

  it("weather-agent 默认同步为聊天型详情配置", async () => {
    const catalog = createMastraBackedAgentEntriesCatalog({
      gateway: createGatewayStub([
        {
          id: "weather-agent",
          name: "Weather Agent",
          description: "查询天气",
          status: "published"
        }
      ]),
      repository: createRepositoryStub({
        async findAgentEntryByKey() {
          return null;
        },
        async upsertAgentEntry(input) {
          return {
            id: "agent-entry-weather",
            ...input
          };
        }
      })
    });

    const entry = await catalog.getEntryByKey("weather-agent");

    expect(entry?.detailConfig.mode).toBe("chat");
    expect(entry?.detailConfig.suggestedPrompts).toContain("上海今天会下雨吗？");
  });

  it("weather-agent 遇到旧的表单型 detailConfig 时会自动升级为聊天型", async () => {
    const catalog = createMastraBackedAgentEntriesCatalog({
      gateway: createGatewayStub([
        {
          id: "weather-agent",
          name: "Weather Agent",
          description: "查询天气",
          status: "published"
        }
      ]),
      repository: createRepositoryStub({
        async findAgentEntryByKey() {
          return {
            id: "agent-entry-weather",
            key: "weather-agent",
            name: "Weather Agent",
            description: "旧天气描述",
            category: "Mastra Agent",
            status: "active",
            targetType: "agent",
            targetId: "weather-agent",
            inputSchema: {},
            artifactSchema: {},
            detailConfig: {
              mode: "form"
            },
            sortOrder: 10
          };
        },
        async upsertAgentEntry(input) {
          return {
            id: "agent-entry-weather",
            ...input
          };
        }
      })
    });

    const entry = await catalog.getEntryByKey("weather-agent");

    expect(entry?.detailConfig.mode).toBe("chat");
    expect(entry?.detailConfig.welcomeMessage).toBe(
      "你好，我可以帮你查询城市天气、体感和降雨趋势。"
    );
  });

  it("workflow 详情会解包 json 包装层并保留 overlay 元数据", async () => {
    const catalog = createMastraBackedAgentEntriesCatalog({
      gateway: {
        ...createGatewayStub([]),
        async listWorkflows() {
          return [
            {
              targetType: "workflow",
              targetId: "lesson-prep-workflow",
              runtimeName: "Lesson Prep Workflow",
              runtimeDescription: "desc",
              inputSchema: {
                json: {
                  type: "object",
                  required: ["grade"],
                  properties: {
                    grade: {
                      type: "string",
                      enum: ["初一", "初二", "初三"]
                    }
                  }
                }
              },
              outputSchema: {},
              stepGraph: [],
              suspendable: false,
              resumable: false,
              source: "mastra"
            }
          ];
        },
        async getWorkflowDetail() {
          return {
            inputSchema: {
              json: {
                type: "object",
                required: ["grade"],
                properties: {
                  grade: {
                    type: "string",
                    enum: ["初一", "初二", "初三"]
                  }
                }
              }
            },
            stepGraph: [],
            steps: {},
            allSteps: {}
          };
        }
      },
      repository: createRepositoryStub({
        listAgentEntries: async () => [
          {
            id: "agent-entry-workflow",
            key: "lesson-prep",
            name: "Lesson Prep Workflow",
            description: "旧描述",
            category: "教学辅助",
            status: "active",
            targetType: "workflow",
            targetId: "lesson-prep-workflow",
            inputSchema: {},
            artifactSchema: {},
            detailConfig: {
              mode: "form",
              formSchema: {
                type: "object",
                required: ["grade"],
                properties: {
                  grade: {
                    title: "授课年级",
                    placeholder: "请选择年级"
                  },
                  extraField: {
                    type: "string"
                  }
                }
              }
            },
            sortOrder: 20
          }
        ],
        async findAgentEntryByKey() {
          return {
            id: "agent-entry-workflow",
            key: "lesson-prep",
            name: "Lesson Prep Workflow",
            description: "旧描述",
            category: "教学辅助",
            status: "active",
            targetType: "workflow",
            targetId: "lesson-prep-workflow",
            inputSchema: {},
            artifactSchema: {},
            detailConfig: {
              mode: "form",
              formSchema: {
                type: "object",
                required: ["grade"],
                properties: {
                  grade: {
                    title: "授课年级",
                    placeholder: "请选择年级"
                  },
                  extraField: {
                    type: "string"
                  }
                }
              }
            },
            sortOrder: 20
          };
        },
        async upsertAgentEntry(input) {
          return {
            id: "agent-entry-workflow",
            ...input
          };
        }
      })
    });

    const entry = await catalog.getEntryByKey("lesson-prep");

    expect(entry?.inputSchema).toEqual({
      type: "object",
      required: ["grade"],
      properties: {
        grade: {
          title: "授课年级",
          placeholder: "请选择年级",
          type: "string",
          enum: ["初一", "初二", "初三"]
        }
      }
    });
  });
});

function createGatewayStub(
  agents: Awaited<ReturnType<MastraGateway["listAgents"]>>
): MastraGateway {
  return {
    resolveTarget(target) {
      return {
        ...target,
        path: `/agents/${target.targetId}`
      };
    },
    async listAgents() {
      return agents;
    },
    async listWorkflows() {
      return [];
    },
    async getWorkflowDetail() {
      return {
        stepGraph: [],
        steps: {},
        allSteps: {}
      };
    },
    async getWorkflowRun() {
      return {
        workflowId: "workflow",
        runId: "run",
        rawStatus: "completed",
        status: "completed",
        result: null,
        error: null,
        steps: null,
        payload: null,
        summary: "运行已完成。",
        errorMessage: null
      };
    },
    async executeWorkflow() {
      return {
        workflowId: "workflow",
        runId: "run",
        rawStatus: "completed",
        status: "completed",
        result: null,
        error: null,
        steps: null,
        payload: null,
        summary: "运行已完成。",
        errorMessage: null
      };
    },
    async checkConnectivity({ identity, target }) {
      return {
        checkedAt: "2026-04-01T10:00:00.000Z",
        runtime: {
          baseUrl: "http://127.0.0.1:4111/",
          reachable: true,
          statusCode: 200
        },
        auth: {
          mode: "user-header",
          forwardedUserId: identity.userId,
          ...(identity.role === undefined ? {} : { forwardedRole: identity.role }),
          verified: true
        },
        target: {
          ...target,
          path: `/agents/${target.targetId}`,
          reachable: true,
          statusCode: 200
        }
      };
    }
  };
}

function createRepositoryStub(
  overrides: {
    findAgentEntryByKey: ProductDomainRepository["findAgentEntryByKey"];
    listAgentEntries?: ProductDomainRepository["listAgentEntries"];
    upsertAgentEntry: (
      input: CreateAgentEntryInput
    ) => ReturnType<ProductDomainRepository["upsertAgentEntry"]>;
  }
): ProductDomainRepository {
  let latestUpsertedRecord:
    | Awaited<ReturnType<ProductDomainDatabase["agentEntry"]["upsertByKey"]>>
    | null = null;
  const database: ProductDomainDatabase = {
    agentEntry: {
      async create() {
        throw new Error("not implemented");
      },
      async upsertByKey(input) {
        const entry = await overrides.upsertAgentEntry({
          ...input,
          inputSchema: input.inputSchema as Record<string, unknown>,
          artifactSchema: input.artifactSchema as Record<string, unknown>,
          detailConfig: input.detailConfig as CreateAgentEntryInput["detailConfig"]
        });

        latestUpsertedRecord = {
          id: entry.id,
          key: entry.key,
          name: entry.name,
          description: entry.description,
          category: entry.category,
          status: entry.status,
          targetType: entry.targetType,
          targetId: entry.targetId,
          inputSchema: entry.inputSchema,
          artifactSchema: entry.artifactSchema,
          detailConfig: entry.detailConfig,
          sortOrder: entry.sortOrder
        };

        return latestUpsertedRecord;
      },
      async findById() {
        return null;
      },
      async findByKey(key) {
        if (latestUpsertedRecord !== null && latestUpsertedRecord.key === key) {
          return latestUpsertedRecord;
        }

        const entry = await overrides.findAgentEntryByKey(key);

        if (entry === null) {
          return null;
        }

        return {
          id: entry.id,
          key: entry.key,
          name: entry.name,
          description: entry.description,
          category: entry.category,
          status: entry.status,
          targetType: entry.targetType,
          targetId: entry.targetId,
          inputSchema: entry.inputSchema,
          artifactSchema: entry.artifactSchema,
          detailConfig: entry.detailConfig,
          sortOrder: entry.sortOrder
        };
      },
      async listAll() {
        if (latestUpsertedRecord !== null) {
          return [latestUpsertedRecord];
        }

        if (overrides.listAgentEntries === undefined) {
          return [];
        }

        const entries = await overrides.listAgentEntries();

        return entries.map((entry) => ({
          id: entry.id,
          key: entry.key,
          name: entry.name,
          description: entry.description,
          category: entry.category,
          status: entry.status,
          targetType: entry.targetType,
          targetId: entry.targetId,
          inputSchema: entry.inputSchema,
          artifactSchema: entry.artifactSchema,
          detailConfig: entry.detailConfig,
          sortOrder: entry.sortOrder
        }));
      },
      async listActive() {
        return latestUpsertedRecord?.status === "active" ? [latestUpsertedRecord] : [];
      },
      async updateById(input) {
        latestUpsertedRecord = {
          id: input.id,
          key: input.key,
          name: input.name,
          description: input.description,
          category: input.category,
          status: input.status,
          targetType: input.targetType,
          targetId: input.targetId,
          inputSchema: input.inputSchema as Record<string, unknown>,
          artifactSchema: input.artifactSchema as Record<string, unknown>,
          detailConfig: input.detailConfig as CreateAgentEntryInput["detailConfig"],
          sortOrder: input.sortOrder
        };

        return latestUpsertedRecord;
      }
    },
    run: {
      async create() {
        throw new Error("not implemented");
      },
      async findById() {
        return null;
      },
      async update() {
        throw new Error("not implemented");
      }
    },
    artifact: {
      async create() {
        throw new Error("not implemented");
      },
      async listByRunId() {
        return [];
      }
    },
    async disconnect() {}
  };

  return new ProductDomainRepository(database);
}
