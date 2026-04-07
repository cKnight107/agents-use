ALTER TABLE "agent_entries"
ADD COLUMN "detail_config" JSONB NOT NULL DEFAULT '{"mode":"form"}';
