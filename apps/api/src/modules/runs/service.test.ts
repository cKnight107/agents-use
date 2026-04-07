import { describe, expect, it } from "vitest";

import type { MastraGateway } from "@agents-use/ai-sdk";
import type { AgentEntry } from "@agents-use/shared";
import type { ProductDomainRepository } from "@agents-use/database";

import { createRunsService } from "./service";

describe("createRunsService", () => {
  it("会使用解包后的 runtime schema 校验输入", async () => {
    const service = createRunsService({
      gateway: createGatewayStub({
        inputSchema: {
          json: {
            type: "object",
            required: ["grade", "context"],
            properties: {
              grade: {
                type: "string",
                enum: ["初一", "初二", "初三"]
              },
              context: {
                type: "object",
                required: ["problemType"],
                properties: {
                  problemType: {
                    type: "string"
                  }
                }
              }
            }
          }
        }
      }),
      repository: createRepositoryStub()
    });

    const result = await service.createRun({
      agentEntryId: "entry-1",
      rawInput: {
        grade: "初三",
        context: {
          problemType: "函数综合题"
        }
      }
    });

    expect(result.status).toBe("completed");
    expect(result.redirectPath).toMatch(/^\/runs\//u);
  });

  it("会拒绝与解包后 schema 不一致的嵌套输入", async () => {
    const service = createRunsService({
      gateway: createGatewayStub({
        inputSchema: {
          json: {
            type: "object",
            required: ["context"],
            properties: {
              context: {
                type: "object",
                required: ["problemType"],
                properties: {
                  problemType: {
                    type: "string"
                  }
                }
              }
            }
          }
        }
      }),
      repository: createRepositoryStub()
    });

    await expect(
      service.createRun({
        agentEntryId: "entry-1",
        rawInput: {
          context: {}
        }
      })
    ).rejects.toMatchObject({
      code: "INVALID_REQUEST",
      statusCode: 400,
      details: {
        errors: ["$.context.problemType 缺少必填字段。"]
      }
    });
  });
});

function createGatewayStub(input: {
  inputSchema: Record<string, unknown>;
}): MastraGateway {
  return {
    resolveTarget(target: { targetId: string; targetType: "agent" | "workflow" }) {
      return {
        ...target,
        path: `/workflows/${target.targetId}`
      };
    },
    async listAgents() {
      return [];
    },
    async listWorkflows() {
      return [];
    },
    async getWorkflowDetail() {
      return {
        name: "Lesson Prep Workflow",
        inputSchema: input.inputSchema,
        stepGraph: [],
        steps: {},
        allSteps: {}
      };
    },
    async getWorkflowRun() {
      throw new Error("not implemented");
    },
    async executeWorkflow() {
      return {
        workflowId: "lesson-prep-workflow",
        runId: "runtime-run-1",
        rawStatus: "completed",
        status: "completed",
        result: {
          summary: "ok"
        },
        error: null,
        steps: {},
        payload: null,
        summary: "运行已完成。",
        errorMessage: null
      };
    },
    async checkConnectivity() {
      throw new Error("not implemented");
    }
  } as unknown as MastraGateway;
}

function createRepositoryStub(): ProductDomainRepository {
  const entry: AgentEntry = {
    id: "entry-1",
    key: "lesson-prep",
    name: "初中数学备课",
    description: "desc",
    category: "Workflow",
    status: "active",
    targetType: "workflow",
    targetId: "lesson-prep-workflow",
    inputSchema: {},
    artifactSchema: {},
    detailConfig: {
      mode: "form"
    },
    sortOrder: 10
  };

  return {
    async findAgentEntryById(id: string) {
      return id === entry.id ? entry : null;
    },
    async createRun(input: Parameters<ProductDomainRepository["createRun"]>[0]) {
      return {
        id: input.id ?? "run-1",
        agentEntryId: input.agentEntryId,
        userId: input.userId,
        status: input.status,
        summary: input.summary ?? null,
        resultText: input.resultText ?? null,
        mastraThreadId: input.mastraThreadId ?? null,
        mastraRunId: input.mastraRunId ?? null,
        startedAt: input.startedAt ?? new Date().toISOString(),
        completedAt: input.completedAt ?? null,
        errorCode: input.errorCode ?? null
      };
    },
    async updateRun(input: Parameters<ProductDomainRepository["updateRun"]>[0]) {
      return {
        id: input.id,
        agentEntryId: entry.id,
        userId: "product-guest-user",
        status: input.status ?? "completed",
        summary: input.summary ?? null,
        resultText: input.resultText ?? null,
        mastraThreadId: input.mastraThreadId ?? null,
        mastraRunId: input.mastraRunId ?? null,
        startedAt: new Date().toISOString(),
        completedAt: input.completedAt ?? null,
        errorCode: input.errorCode ?? null
      };
    },
    async createArtifacts() {
      return [];
    },
    async findRunById() {
      return null;
    },
    async listArtifactsByRunId() {
      return [];
    }
  } as unknown as ProductDomainRepository;
}
