import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, it } from "node:test";

import { ProductDomainRepository } from "./product-domain-repository";

describe("ProductDomainRepository", () => {
  it("createRun 会保留 AgentEntry 关联并写入扩展字段", async () => {
    let capturedData:
      | {
          agentEntryId: string;
          usage: Record<string, unknown> | null | undefined;
          cost: Record<string, unknown> | null | undefined;
        }
      | undefined;
    const repository = new ProductDomainRepository({
      agentEntry: {
        async create() {
          throw new Error("not implemented");
        },
        async upsertByKey() {
          throw new Error("not implemented");
        },
        async findById() {
          return null;
        },
        async findByKey() {
          return null;
        },
        async listAll() {
          return [];
        },
        async listActive() {
          return [];
        },
        async updateById() {
          throw new Error("not implemented");
        }
      },
      run: {
        async create(input) {
          capturedData = input;

          return {
            id: "run-1",
            agentEntryId: "agent-1",
            userId: "user-1",
            status: "pending",
            summary: "等待执行",
            resultText: null,
            mastraThreadId: null,
            mastraRunId: null,
            usage: {
              promptTokens: 10
            },
            cost: null,
            startedAt: new Date("2026-04-01T08:00:00.000Z"),
            completedAt: null,
            errorCode: null,
            createdAt: new Date("2026-04-01T08:00:00.000Z"),
            updatedAt: new Date("2026-04-01T08:00:00.000Z")
          };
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
    });

    const run = await repository.createRun({
      agentEntryId: "agent-1",
      userId: "user-1",
      status: "pending",
      summary: "等待执行",
      usage: {
        promptTokens: 10
      },
      cost: null,
      startedAt: "2026-04-01T08:00:00.000Z"
    });

    assert.equal(capturedData?.agentEntryId, "agent-1");
    assert.deepEqual(capturedData?.usage, {
      promptTokens: 10
    });
    assert.equal(capturedData?.cost, null);
    assert.equal(run.agentEntryId, "agent-1");
    assert.equal(run.status, "pending");
    assert.equal(run.startedAt, "2026-04-01T08:00:00.000Z");
  });

  it("upsertAgentEntry 会按 key 写入最新的 AgentEntry 数据", async () => {
    let capturedData:
      | {
          key: string;
          targetId: string;
          status: string;
        }
      | undefined;
    const repository = new ProductDomainRepository({
      agentEntry: {
        async create() {
          throw new Error("not implemented");
        },
        async upsertByKey(input) {
          capturedData = input;

          return {
            id: "agent-entry-1",
            key: input.key,
            name: input.name,
            description: input.description,
            category: input.category,
            status: input.status,
            targetType: input.targetType,
            targetId: input.targetId,
            inputSchema: input.inputSchema,
            artifactSchema: input.artifactSchema,
            detailConfig: input.detailConfig,
            sortOrder: input.sortOrder,
            createdAt: new Date("2026-04-01T08:00:00.000Z"),
            updatedAt: new Date("2026-04-01T08:00:00.000Z")
          };
        },
        async findById() {
          return null;
        },
        async findByKey() {
          return null;
        },
        async listAll() {
          return [];
        },
        async listActive() {
          return [];
        },
        async updateById() {
          throw new Error("not implemented");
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
    });

    const entry = await repository.upsertAgentEntry({
      key: "research-assistant",
      name: "Research Assistant",
      description: "由 Mastra 提供",
      category: "Mastra / openai",
      status: "active",
      targetType: "agent",
      targetId: "research-assistant",
      inputSchema: {},
      artifactSchema: {},
      detailConfig: {
        mode: "form"
      },
      sortOrder: 10
    });

    assert.equal(capturedData?.key, "research-assistant");
    assert.equal(capturedData?.targetId, "research-assistant");
    assert.equal(capturedData?.status, "active");
    assert.equal(entry.key, "research-assistant");
    assert.equal(entry.status, "active");
  });

  it("基线迁移包含核心表、关系与排序索引", () => {
    const migrationSql = readFileSync(
      resolve(
        process.cwd(),
        "prisma/migrations/20260401173000_product_domain_baseline/migration.sql"
      ),
      "utf8"
    );

    assert.match(migrationSql, /CREATE TABLE "agent_entries"/);
    assert.match(migrationSql, /CREATE TABLE "runs"/);
    assert.match(migrationSql, /CREATE TABLE "artifacts"/);
    assert.match(migrationSql, /FOREIGN KEY \("agent_entry_id"\)/);
    assert.match(migrationSql, /FOREIGN KEY \("run_id"\)/);
    assert.match(
      migrationSql,
      /CREATE INDEX "artifacts_run_id_order_idx" ON "artifacts"\("run_id", "order"\)/
    );
    assert.match(migrationSql, /"usage" JSONB/);
    assert.match(migrationSql, /"cost" JSONB/);
  });

  it("详情体验迁移为 AgentEntry 增加 detail_config 字段", () => {
    const migrationSql = readFileSync(
      resolve(
        process.cwd(),
        "prisma/migrations/20260402090000_agent_entry_detail_config/migration.sql"
      ),
      "utf8"
    );

    assert.match(
      migrationSql,
      /ALTER TABLE "agent_entries"\s+ADD COLUMN "detail_config" JSONB/
    );
    assert.match(migrationSql, /DEFAULT '\{\"mode\":\"form\"\}'/);
  });
});
