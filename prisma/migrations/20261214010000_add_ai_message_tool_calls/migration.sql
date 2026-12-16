ALTER TABLE "public"."ai_messages"
ADD COLUMN "tool_calls" JSONB NOT NULL DEFAULT '[]';
