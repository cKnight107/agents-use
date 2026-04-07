import { describe, expect, it } from "vitest";

import type { MastraGateway } from "@agents-use/ai-sdk";
import type {
  DatabaseAgentEntryRecord,
  ProductDomainDatabase
} from "@agents-use/database";
import { ProductDomainRepository } from "@agents-use/database";

import { createAdminCatalog } from "./service";

describe("createAdminCatalog", () => {
  it("listWorkflowTargets 会把 runtime workflow 同步写入 agent_entries", async () => {
    const upsertedKeys: string[] = [];
    const repository = createRepositoryStub({
      onUpsert(record) {
        upsertedKeys.push(record.key);
      }
    });
    const catalog = createAdminCatalog({
      gateway: createGatewayStub(),
      repository
    });

    const workflows = await catalog.listWorkflowTargets({
      userId: "admin-1",
      role: "admin"
    });
    const entries = await repository.listAgentEntries();

    expect(workflows).toHaveLength(2);
    expect(upsertedKeys).toEqual(["workflow-weather", "workflow-himt-demo"]);
    expect(entries.map((entry) => entry.targetId)).toEqual([
      "weather-workflow",
      "himt-test-workflow"
    ]);
    expect(entries.map((entry) => entry.targetType)).toEqual(["workflow", "workflow"]);
  });
});

function createGatewayStub(): MastraGateway {
  return {
    resolveTarget(target) {
      return {
        ...target,
        path: `/${target.targetType}s/${target.targetId}`
      };
    },
    async listAgents() {
      return [];
    },
    async listWorkflows() {
      return [
        {
          targetType: "workflow",
          targetId: "weather-workflow",
          runtimeName: "Weather Workflow",
          runtimeDescription: "获取天气信息",
          inputSchema: {
            type: "object",
            properties: {
              city: {
                type: "string"
              }
            }
          },
          outputSchema: {
            type: "object"
          },
          stepGraph: [{ type: "step" }],
          suspendable: false,
          resumable: false,
          source: "mastra"
        },
        {
          targetType: "workflow",
          targetId: "himt-test-workflow",
          runtimeName: "HIMT Workflow",
          runtimeDescription: "等待补充输入",
          inputSchema: {
            type: "object"
          },
          outputSchema: {
            type: "object"
          },
          stepGraph: [{ type: "suspend" }],
          suspendable: true,
          resumable: true,
          source: "mastra"
        }
      ];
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
    async checkConnectivity() {
      return {
        checkedAt: "2026-04-02T00:00:00.000Z",
        runtime: {
          baseUrl: "http://127.0.0.1:4111/",
          reachable: true,
          statusCode: 200
        },
        auth: {
          mode: "user-header",
          forwardedUserId: "admin-1",
          forwardedRole: "admin",
          verified: true
        },
        target: {
          targetType: "workflow",
          targetId: "weather-workflow",
          path: "/workflows/weather-workflow",
          reachable: true,
          statusCode: 200
        }
      };
    }
  };
}

function createRepositoryStub(input: {
  onUpsert(record: DatabaseAgentEntryRecord): void;
}) {
  const records = new Map<string, DatabaseAgentEntryRecord>();
  const database: ProductDomainDatabase = {
    agentEntry: {
      async create() {
        throw new Error("not implemented");
      },
      async upsertByKey(record) {
        const normalized: DatabaseAgentEntryRecord = {
          id: record.id ?? `entry-${record.key}`,
          ...record,
          createdAt: new Date("2026-04-02T00:00:00.000Z"),
          updatedAt: new Date("2026-04-02T00:00:00.000Z")
        };
        records.set(normalized.id, normalized);
        input.onUpsert(normalized);

        return normalized;
      },
      async findById(id) {
        return records.get(id) ?? null;
      },
      async findByKey(key) {
        return [...records.values()].find((record) => record.key === key) ?? null;
      },
      async listAll() {
        return [...records.values()];
      },
      async listActive() {
        return [...records.values()].filter((record) => record.status === "active");
      },
      async updateById(record) {
        const existing = records.get(record.id);

        if (existing === undefined) {
          throw new Error(`missing record ${record.id}`);
        }

        const updated: DatabaseAgentEntryRecord = {
          ...existing,
          ...record,
          updatedAt: new Date("2026-04-02T00:00:00.000Z")
        };
        records.set(updated.id, updated);

        return updated;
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
    }
  };

  return new ProductDomainRepository(database);
}
