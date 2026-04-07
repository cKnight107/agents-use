import type { AgentEntry, Artifact, ArtifactKind, Run, RunStatus } from "@agents-use/shared";
import { schemas } from "@agents-use/shared";

import {
  type DatabaseAgentEntryRecord,
  type DatabaseArtifactRecord,
  type DatabaseRunRecord,
  mapAgentEntryRecord,
  mapArtifactKindToDatabase,
  mapArtifactRecord,
  mapRunRecord
} from "./mappers";

export type ProductDomainDatabase = {
  agentEntry: {
    create(input: PersistedAgentEntryInput): Promise<DatabaseAgentEntryRecord>;
    upsertByKey(input: PersistedAgentEntryInput): Promise<DatabaseAgentEntryRecord>;
    findById(id: string): Promise<DatabaseAgentEntryRecord | null>;
    findByKey(key: string): Promise<DatabaseAgentEntryRecord | null>;
    listAll(): Promise<DatabaseAgentEntryRecord[]>;
    listActive(): Promise<DatabaseAgentEntryRecord[]>;
    updateById(input: PersistedAgentEntryInput & { id: string }): Promise<DatabaseAgentEntryRecord>;
  };
  run: {
    create(input: PersistedRunInput): Promise<DatabaseRunRecord>;
    findById(id: string): Promise<DatabaseRunRecord | null>;
    update(input: PersistedRunUpdateInput & { id: string }): Promise<DatabaseRunRecord>;
  };
  artifact: {
    create(input: PersistedArtifactInput): Promise<DatabaseArtifactRecord>;
    listByRunId(runId: string): Promise<DatabaseArtifactRecord[]>;
  };
  disconnect?(): Promise<void>;
};

export type CreateAgentEntryInput = {
  id?: string;
  key: string;
  name: string;
  description: string;
  category: string;
  status: AgentEntry["status"];
  targetType: AgentEntry["targetType"];
  targetId: string;
  inputSchema: Record<string, unknown>;
  artifactSchema: Record<string, unknown>;
  detailConfig: AgentEntry["detailConfig"];
  sortOrder: number;
};

export type CreateRunInput = {
  id?: string;
  agentEntryId: string;
  userId: string;
  status: RunStatus;
  summary?: string | null;
  resultText?: string | null;
  mastraThreadId?: string | null;
  mastraRunId?: string | null;
  usage?: Record<string, unknown> | null;
  cost?: Record<string, unknown> | null;
  startedAt?: string;
  completedAt?: string | null;
  errorCode?: string | null;
};

export type UpdateRunInput = {
  id: string;
  status?: RunStatus;
  summary?: string | null;
  resultText?: string | null;
  mastraThreadId?: string | null;
  mastraRunId?: string | null;
  usage?: Record<string, unknown> | null;
  cost?: Record<string, unknown> | null;
  completedAt?: string | null;
  errorCode?: string | null;
};

export type CreateArtifactInput = {
  id?: string;
  runId: string;
  kind: ArtifactKind;
  title: string;
  payload: Record<string, unknown>;
  order: number;
};

export type PersistedAgentEntryInput = Omit<
  DatabaseAgentEntryRecord,
  "id" | "createdAt" | "updatedAt"
> & {
  id?: string;
};
export type PersistedRunInput = {
  id?: string;
  agentEntryId: string;
  userId: string;
  status: RunStatus;
  summary: string | null;
  resultText: string | null;
  mastraThreadId: string | null;
  mastraRunId: string | null;
  usage: Record<string, unknown> | null;
  cost: Record<string, unknown> | null;
  startedAt: Date;
  completedAt: Date | null;
  errorCode: string | null;
};
export type PersistedRunUpdateInput = {
  status?: RunStatus;
  summary?: string | null;
  resultText?: string | null;
  mastraThreadId?: string | null;
  mastraRunId?: string | null;
  usage?: Record<string, unknown> | null;
  cost?: Record<string, unknown> | null;
  completedAt?: Date | null;
  errorCode?: string | null;
};
export type PersistedArtifactInput = Omit<
  DatabaseArtifactRecord,
  "id" | "createdAt" | "updatedAt"
> & {
  id?: string;
};

export class ProductDomainRepository {
  constructor(private readonly database: ProductDomainDatabase) {}

  async createAgentEntry(input: CreateAgentEntryInput): Promise<AgentEntry> {
    const record = await this.database.agentEntry.create(toPersistedAgentEntryInput(input));

    return mapAgentEntryRecord(record);
  }

  async upsertAgentEntry(input: CreateAgentEntryInput): Promise<AgentEntry> {
    const record = await this.database.agentEntry.upsertByKey(
      toPersistedAgentEntryInput(input)
    );

    return mapAgentEntryRecord(record);
  }

  async findAgentEntryById(id: string): Promise<AgentEntry | null> {
    const record = await this.database.agentEntry.findById(id);

    return record === null ? null : mapAgentEntryRecord(record);
  }

  async findAgentEntryByKey(key: string): Promise<AgentEntry | null> {
    const record = await this.database.agentEntry.findByKey(key);

    return record === null ? null : mapAgentEntryRecord(record);
  }

  async listActiveAgentEntries(): Promise<AgentEntry[]> {
    const records = await this.database.agentEntry.listActive();

    return records.map(mapAgentEntryRecord);
  }

  async listAgentEntries(): Promise<AgentEntry[]> {
    const records = await this.database.agentEntry.listAll();

    return records.map(mapAgentEntryRecord);
  }

  async updateAgentEntry(input: CreateAgentEntryInput & { id: string }): Promise<AgentEntry> {
    const record = await this.database.agentEntry.updateById(
      toPersistedAgentEntryInput(input) as PersistedAgentEntryInput & { id: string }
    );

    return mapAgentEntryRecord(record);
  }

  async createRun(input: CreateRunInput): Promise<Run> {
    const data: PersistedRunInput = {
      agentEntryId: input.agentEntryId,
      userId: input.userId,
      status: input.status,
      summary: input.summary ?? null,
      resultText: input.resultText ?? null,
      mastraThreadId: input.mastraThreadId ?? null,
      mastraRunId: input.mastraRunId ?? null,
      usage: toNullablePlainObject(input.usage) ?? null,
      cost: toNullablePlainObject(input.cost) ?? null,
      startedAt: toRequiredDate(input.startedAt ?? new Date().toISOString()),
      completedAt: toOptionalDate(input.completedAt) ?? null,
      errorCode: input.errorCode ?? null
    };

    if (input.id !== undefined) {
      data.id = input.id;
    }

    const record = await this.database.run.create(data);

    return mapRunRecord(record);
  }

  async findRunById(id: string): Promise<Run | null> {
    const record = await this.database.run.findById(id);

    return record === null ? null : mapRunRecord(record);
  }

  async updateRun(input: UpdateRunInput): Promise<Run> {
    const record = await this.database.run.update({
      id: input.id,
      ...(input.status === undefined ? {} : { status: input.status }),
      ...(input.summary === undefined ? {} : { summary: input.summary ?? null }),
      ...(input.resultText === undefined ? {} : { resultText: input.resultText ?? null }),
      ...(input.mastraThreadId === undefined
        ? {}
        : { mastraThreadId: input.mastraThreadId ?? null }),
      ...(input.mastraRunId === undefined ? {} : { mastraRunId: input.mastraRunId ?? null }),
      ...(input.usage === undefined ? {} : { usage: toNullablePlainObject(input.usage) ?? null }),
      ...(input.cost === undefined ? {} : { cost: toNullablePlainObject(input.cost) ?? null }),
      ...(input.completedAt === undefined
        ? {}
        : { completedAt: toOptionalDate(input.completedAt) ?? null }),
      ...(input.errorCode === undefined ? {} : { errorCode: input.errorCode ?? null })
    });

    return mapRunRecord(record);
  }

  async createArtifacts(inputs: readonly CreateArtifactInput[]): Promise<Artifact[]> {
    if (inputs.length === 0) {
      return [];
    }

    const records = await Promise.all(
      inputs.map((input) => {
        const data: PersistedArtifactInput = {
          runId: input.runId,
          kind: mapArtifactKindToDatabase(input.kind),
          title: input.title,
          payload: toRequiredPlainObject(input.payload),
          order: input.order
        };

        if (input.id !== undefined) {
          data.id = input.id;
        }

        return this.database.artifact.create(data);
      })
    );

    return records.map(mapArtifactRecord);
  }

  async listArtifactsByRunId(runId: string): Promise<Artifact[]> {
    const records = await this.database.artifact.listByRunId(runId);

    return records.map(mapArtifactRecord);
  }

  async disconnect() {
    await this.database.disconnect?.();
  }
}

function toPersistedAgentEntryInput(
  input: CreateAgentEntryInput
): PersistedAgentEntryInput {
  const data: PersistedAgentEntryInput = {
    key: input.key,
    name: input.name,
    description: input.description,
    category: input.category,
    status: input.status,
    targetType: input.targetType,
    targetId: input.targetId,
    inputSchema: toRequiredPlainObject(input.inputSchema),
    artifactSchema: toRequiredPlainObject(input.artifactSchema),
    detailConfig: toRequiredDetailConfig(input.detailConfig),
    sortOrder: input.sortOrder
  };

  if (input.id !== undefined) {
    data.id = input.id;
  }

  return data;
}

function toRequiredPlainObject(value: Record<string, unknown>): Record<string, unknown> {
  return schemas.plainObjectSchema.parse(value);
}

function toRequiredDetailConfig(value: AgentEntry["detailConfig"]) {
  return schemas.agentDetailConfigSchema.parse(value);
}

function toNullablePlainObject(
  value: Record<string, unknown> | null | undefined
): Record<string, unknown> | null | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (value === null) {
    return null;
  }

  return toRequiredPlainObject(value);
}

function toRequiredDate(value: string): Date {
  return new Date(schemas.isoDateTimeStringSchema.parse(value));
}

function toOptionalDate(value: string | null | undefined): Date | null | undefined {
  if (value === undefined) {
    return undefined;
  }

  if (value === null) {
    return null;
  }

  return toRequiredDate(value);
}
