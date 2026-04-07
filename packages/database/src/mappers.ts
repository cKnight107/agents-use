import { schemas } from "@agents-use/shared";
import type {
  AgentEntry,
  AgentDetailConfig,
  AgentEntryStatus,
  AgentTargetType,
  Artifact,
  ArtifactKind,
  Run,
  RunStatus
} from "@agents-use/shared";

export type DatabaseArtifactKind =
  | "markdown"
  | "steps"
  | "table"
  | "code"
  | "form"
  | "file_list"
  | "task_result";

export type DatabaseAgentEntryRecord = {
  id: string;
  key: string;
  name: string;
  description: string;
  category: string;
  status: AgentEntryStatus;
  targetType: AgentTargetType;
  targetId: string;
  inputSchema: unknown;
  artifactSchema: unknown;
  detailConfig: unknown;
  sortOrder: number;
  createdAt?: Date;
  updatedAt?: Date;
};

export type DatabaseRunRecord = {
  id: string;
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
  createdAt?: Date;
  updatedAt?: Date;
};

export type DatabaseArtifactRecord = {
  id: string;
  runId: string;
  kind: DatabaseArtifactKind;
  title: string;
  payload: unknown;
  order: number;
  createdAt?: Date;
  updatedAt?: Date;
};

const artifactKindToDatabaseMap: Record<ArtifactKind, DatabaseArtifactKind> = {
  markdown: "markdown",
  steps: "steps",
  table: "table",
  code: "code",
  form: "form",
  "file-list": "file_list",
  "task-result": "task_result"
};

const artifactKindFromDatabaseMap: Record<DatabaseArtifactKind, ArtifactKind> = {
  markdown: "markdown",
  steps: "steps",
  table: "table",
  code: "code",
  form: "form",
  file_list: "file-list",
  task_result: "task-result"
};

export function mapArtifactKindToDatabase(kind: ArtifactKind): DatabaseArtifactKind {
  return artifactKindToDatabaseMap[kind];
}

export function mapArtifactKindFromDatabase(kind: DatabaseArtifactKind): ArtifactKind {
  return artifactKindFromDatabaseMap[kind];
}

export function mapAgentEntryRecord(record: DatabaseAgentEntryRecord): AgentEntry {
  return {
    id: record.id,
    key: record.key,
    name: record.name,
    description: record.description,
    category: record.category,
    status: record.status,
    targetType: record.targetType,
    targetId: record.targetId,
    inputSchema: parsePlainObject(record.inputSchema),
    artifactSchema: parsePlainObject(record.artifactSchema),
    detailConfig: parseDetailConfig(record.detailConfig),
    sortOrder: record.sortOrder
  };
}

export function mapRunRecord(record: DatabaseRunRecord): Run {
  return {
    id: record.id,
    agentEntryId: record.agentEntryId,
    userId: record.userId,
    status: record.status,
    summary: record.summary,
    resultText: record.resultText,
    mastraThreadId: record.mastraThreadId,
    mastraRunId: record.mastraRunId,
    startedAt: record.startedAt.toISOString(),
    completedAt: record.completedAt?.toISOString() ?? null,
    errorCode: record.errorCode
  };
}

export function mapArtifactRecord(record: DatabaseArtifactRecord): Artifact {
  return {
    id: record.id,
    runId: record.runId,
    kind: mapArtifactKindFromDatabase(record.kind),
    title: record.title,
    payload: parsePlainObject(record.payload),
    order: record.order
  };
}

function parsePlainObject(value: unknown): Record<string, unknown> {
  return schemas.plainObjectSchema.parse(value);
}

function parseDetailConfig(value: unknown): AgentDetailConfig {
  return schemas.agentDetailConfigSchema.parse(value);
}
