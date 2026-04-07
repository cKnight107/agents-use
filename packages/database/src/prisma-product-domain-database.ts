import { schemas } from "@agents-use/shared";

import {
  Prisma,
  PrismaClient,
  type AgentEntry as PrismaAgentEntry,
  type Artifact as PrismaArtifact,
  type Run as PrismaRun
} from "./generated/client/client";
import type {
  DatabaseAgentEntryRecord,
  DatabaseArtifactRecord,
  DatabaseRunRecord
} from "./mappers";
import { ProductDomainRepository } from "./product-domain-repository";
import type {
  PersistedAgentEntryInput,
  PersistedArtifactInput,
  PersistedRunInput,
  PersistedRunUpdateInput,
  ProductDomainDatabase
} from "./product-domain-repository";

type GlobalPrismaState = typeof globalThis & {
  __agentsUsePrismaClient__?: PrismaClient;
};

export type PrismaProductDomainDatabaseOptions = {
  prisma?: PrismaClient;
};

export function getPrismaClient(): PrismaClient {
  const globalState = globalThis as GlobalPrismaState;

  if (globalState.__agentsUsePrismaClient__ === undefined) {
    globalState.__agentsUsePrismaClient__ = new PrismaClient();
  }

  return globalState.__agentsUsePrismaClient__;
}

export function createPrismaProductDomainDatabase(
  options: PrismaProductDomainDatabaseOptions = {}
): ProductDomainDatabase {
  const prisma = options.prisma ?? getPrismaClient();

  return {
    agentEntry: {
      async create(input: PersistedAgentEntryInput) {
        const record = await prisma.agentEntry.create({
          data: toAgentEntryCreateInput(input)
        });

        return mapPrismaAgentEntryRecord(record);
      },
      async upsertByKey(input: PersistedAgentEntryInput) {
        const record = await prisma.agentEntry.upsert({
          where: {
            key: input.key
          },
          create: toAgentEntryCreateInput(input),
          update: toAgentEntryUpdateInput(input)
        });

        return mapPrismaAgentEntryRecord(record);
      },
      async findById(id: string) {
        const record = await prisma.agentEntry.findUnique({
          where: {
            id
          }
        });

        return record === null ? null : mapPrismaAgentEntryRecord(record);
      },
      async findByKey(key: string) {
        const record = await prisma.agentEntry.findUnique({
          where: {
            key
          }
        });

        return record === null ? null : mapPrismaAgentEntryRecord(record);
      },
      async listAll() {
        const records = await prisma.agentEntry.findMany({
          orderBy: [{ sortOrder: "asc" }, { id: "asc" }]
        });

        return records.map(mapPrismaAgentEntryRecord);
      },
      async listActive() {
        const records = await prisma.agentEntry.findMany({
          where: {
            status: "active"
          },
          orderBy: [{ sortOrder: "asc" }, { id: "asc" }]
        });

        return records.map(mapPrismaAgentEntryRecord);
      },
      async updateById(input) {
        const record = await prisma.agentEntry.update({
          where: {
            id: input.id
          },
          data: toAgentEntryUpdateInput(input)
        });

        return mapPrismaAgentEntryRecord(record);
      }
    },
    run: {
      async create(input: PersistedRunInput) {
        const record = await prisma.run.create({
          data: toRunCreateInput(input)
        });

        return mapPrismaRunRecord(record);
      },
      async findById(id: string) {
        const record = await prisma.run.findUnique({
          where: {
            id
          }
        });

        return record === null ? null : mapPrismaRunRecord(record);
      },
      async update(input) {
        const record = await prisma.run.update({
          where: {
            id: input.id
          },
          data: toRunUpdateInput(input)
        });

        return mapPrismaRunRecord(record);
      }
    },
    artifact: {
      async create(input: PersistedArtifactInput) {
        const record = await prisma.artifact.create({
          data: toArtifactCreateInput(input)
        });

        return mapPrismaArtifactRecord(record);
      },
      async listByRunId(runId: string) {
        const records = await prisma.artifact.findMany({
          where: {
            runId
          },
          orderBy: [{ order: "asc" }, { id: "asc" }]
        });

        return records.map(mapPrismaArtifactRecord);
      }
    },
    disconnect() {
      return prisma.$disconnect();
    }
  };
}

export function createPrismaProductDomainRepository(
  options: PrismaProductDomainDatabaseOptions = {}
) {
  return new ProductDomainRepository(createPrismaProductDomainDatabase(options));
}

function toAgentEntryCreateInput(
  input: PersistedAgentEntryInput
): Prisma.AgentEntryUncheckedCreateInput {
  const data: Prisma.AgentEntryUncheckedCreateInput = {
    key: input.key,
    name: input.name,
    description: input.description,
    category: input.category,
    status: input.status,
    targetType: input.targetType,
    targetId: input.targetId,
    inputSchema: toPrismaJsonObject(input.inputSchema),
    artifactSchema: toPrismaJsonObject(input.artifactSchema),
    detailConfig: toPrismaJsonObject(input.detailConfig),
    sortOrder: input.sortOrder
  };

  if (input.id !== undefined) {
    data.id = input.id;
  }

  return data;
}

function toAgentEntryUpdateInput(
  input: PersistedAgentEntryInput
): Prisma.AgentEntryUncheckedUpdateInput {
  return {
    key: input.key,
    name: input.name,
    description: input.description,
    category: input.category,
    status: input.status,
    targetType: input.targetType,
    targetId: input.targetId,
    inputSchema: toPrismaJsonObject(input.inputSchema),
    artifactSchema: toPrismaJsonObject(input.artifactSchema),
    detailConfig: toPrismaJsonObject(input.detailConfig),
    sortOrder: input.sortOrder
  };
}

function toRunCreateInput(input: PersistedRunInput): Prisma.RunUncheckedCreateInput {
  const data: Prisma.RunUncheckedCreateInput = {
    agentEntryId: input.agentEntryId,
    userId: input.userId,
    status: input.status,
    summary: input.summary,
    resultText: input.resultText,
    mastraThreadId: input.mastraThreadId,
    mastraRunId: input.mastraRunId,
    usage: toNullablePrismaJsonObject(input.usage),
    cost: toNullablePrismaJsonObject(input.cost),
    startedAt: input.startedAt,
    completedAt: input.completedAt,
    errorCode: input.errorCode
  };

  if (input.id !== undefined) {
    data.id = input.id;
  }

  return data;
}

function toRunUpdateInput(
  input: PersistedRunUpdateInput & { id: string }
): Prisma.RunUncheckedUpdateInput {
  return {
    ...(input.status === undefined ? {} : { status: input.status }),
    ...(input.summary === undefined ? {} : { summary: input.summary }),
    ...(input.resultText === undefined ? {} : { resultText: input.resultText }),
    ...(input.mastraThreadId === undefined
      ? {}
      : { mastraThreadId: input.mastraThreadId }),
    ...(input.mastraRunId === undefined ? {} : { mastraRunId: input.mastraRunId }),
    ...(input.usage === undefined
      ? {}
      : { usage: input.usage === null ? Prisma.JsonNull : toPrismaJsonObject(input.usage) }),
    ...(input.cost === undefined
      ? {}
      : { cost: input.cost === null ? Prisma.JsonNull : toPrismaJsonObject(input.cost) }),
    ...(input.completedAt === undefined ? {} : { completedAt: input.completedAt }),
    ...(input.errorCode === undefined ? {} : { errorCode: input.errorCode })
  };
}

function toArtifactCreateInput(
  input: PersistedArtifactInput
): Prisma.ArtifactUncheckedCreateInput {
  const data: Prisma.ArtifactUncheckedCreateInput = {
    runId: input.runId,
    kind: input.kind,
    title: input.title,
    payload: toPrismaJsonObject(input.payload),
    order: input.order
  };

  if (input.id !== undefined) {
    data.id = input.id;
  }

  return data;
}

function mapPrismaAgentEntryRecord(record: PrismaAgentEntry): DatabaseAgentEntryRecord {
  return {
    id: record.id,
    key: record.key,
    name: record.name,
    description: record.description,
    category: record.category,
    status: record.status,
    targetType: record.targetType,
    targetId: record.targetId,
    inputSchema: toDatabasePlainObject(record.inputSchema),
    artifactSchema: toDatabasePlainObject(record.artifactSchema),
    detailConfig: toDatabasePlainObject(record.detailConfig),
    sortOrder: record.sortOrder,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt
  };
}

function mapPrismaRunRecord(record: PrismaRun): DatabaseRunRecord {
  return {
    id: record.id,
    agentEntryId: record.agentEntryId,
    userId: record.userId,
    status: record.status,
    summary: record.summary,
    resultText: record.resultText,
    mastraThreadId: record.mastraThreadId,
    mastraRunId: record.mastraRunId,
    usage: toNullableDatabasePlainObject(record.usage),
    cost: toNullableDatabasePlainObject(record.cost),
    startedAt: record.startedAt,
    completedAt: record.completedAt,
    errorCode: record.errorCode,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt
  };
}

function mapPrismaArtifactRecord(record: PrismaArtifact): DatabaseArtifactRecord {
  return {
    id: record.id,
    runId: record.runId,
    kind: record.kind,
    title: record.title,
    payload: toDatabasePlainObject(record.payload),
    order: record.order,
    createdAt: record.createdAt,
    updatedAt: record.updatedAt
  };
}

function toPrismaJsonObject(value: unknown): Prisma.InputJsonObject {
  return Object.fromEntries(
    Object.entries(toDatabasePlainObject(value)).map(([key, item]) => [
      key,
      toPrismaInputJsonPropertyValue(item)
    ])
  ) as Prisma.InputJsonObject;
}

function toNullablePrismaJsonObject(
  value: Record<string, unknown> | null
): Prisma.InputJsonObject | Prisma.NullableJsonNullValueInput {
  if (value === null) {
    return Prisma.JsonNull;
  }

  return toPrismaJsonObject(value);
}

function toPrismaInputJsonPropertyValue(
  value: unknown
): Prisma.InputJsonValue | null {
  if (
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }

  if (value === null) {
    return null;
  }

  if (Array.isArray(value)) {
    return value.map((item) => toPrismaInputJsonPropertyValue(item)) as Prisma.InputJsonArray;
  }

  if (isPlainObject(value)) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, toPrismaInputJsonPropertyValue(item)])
    ) as Prisma.InputJsonObject;
  }

  throw new TypeError("Expected JSON-serializable value.");
}

function toDatabasePlainObject(value: Prisma.JsonValue | unknown): Record<string, unknown> {
  return schemas.plainObjectSchema.parse(value);
}

function toNullableDatabasePlainObject(
  value: Prisma.JsonValue | null
): Record<string, unknown> | null {
  if (value === null) {
    return null;
  }

  return toDatabasePlainObject(value);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
