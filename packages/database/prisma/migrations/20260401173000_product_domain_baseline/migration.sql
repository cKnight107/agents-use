CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TYPE "AgentEntryStatus" AS ENUM ('draft', 'active', 'inactive');
CREATE TYPE "AgentTargetType" AS ENUM ('agent', 'workflow');
CREATE TYPE "RunStatus" AS ENUM ('pending', 'running', 'waiting_input', 'completed', 'failed', 'cancelled');
CREATE TYPE "ArtifactKind" AS ENUM ('markdown', 'steps', 'table', 'code', 'form', 'file-list', 'task-result');

CREATE TABLE "agent_entries" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "key" VARCHAR(120) NOT NULL,
    "name" VARCHAR(200) NOT NULL,
    "description" TEXT NOT NULL,
    "category" VARCHAR(120) NOT NULL,
    "status" "AgentEntryStatus" NOT NULL,
    "target_type" "AgentTargetType" NOT NULL,
    "target_id" VARCHAR(191) NOT NULL,
    "input_schema" JSONB NOT NULL DEFAULT '{}',
    "artifact_schema" JSONB NOT NULL DEFAULT '{}',
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "agent_entries_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "runs" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "agent_entry_id" UUID NOT NULL,
    "user_id" VARCHAR(191) NOT NULL,
    "status" "RunStatus" NOT NULL,
    "summary" TEXT,
    "result_text" TEXT,
    "mastra_thread_id" VARCHAR(191),
    "mastra_run_id" VARCHAR(191),
    "usage" JSONB,
    "cost" JSONB,
    "started_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "completed_at" TIMESTAMPTZ(6),
    "error_code" VARCHAR(120),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "runs_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "artifacts" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "run_id" UUID NOT NULL,
    "kind" "ArtifactKind" NOT NULL,
    "title" VARCHAR(200) NOT NULL,
    "payload" JSONB NOT NULL,
    "order" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "artifacts_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "agent_entries_key_key" ON "agent_entries"("key");
CREATE INDEX "agent_entries_status_sort_order_id_idx" ON "agent_entries"("status", "sort_order", "id");
CREATE INDEX "runs_agent_entry_id_started_at_idx" ON "runs"("agent_entry_id", "started_at" DESC);
CREATE INDEX "runs_user_id_started_at_idx" ON "runs"("user_id", "started_at" DESC);
CREATE INDEX "runs_status_started_at_idx" ON "runs"("status", "started_at" DESC);
CREATE INDEX "artifacts_run_id_order_idx" ON "artifacts"("run_id", "order");

ALTER TABLE "runs"
    ADD CONSTRAINT "runs_agent_entry_id_fkey"
    FOREIGN KEY ("agent_entry_id")
    REFERENCES "agent_entries"("id")
    ON DELETE RESTRICT
    ON UPDATE CASCADE;

ALTER TABLE "artifacts"
    ADD CONSTRAINT "artifacts_run_id_fkey"
    FOREIGN KEY ("run_id")
    REFERENCES "runs"("id")
    ON DELETE CASCADE
    ON UPDATE CASCADE;
