-- CreateEnum
CREATE TYPE "ActionKind" AS ENUM ('join_notification', 'friend_welcome');

-- CreateTable
CREATE TABLE "bot_actions" (
    "id" TEXT NOT NULL,
    "bot_id" INTEGER NOT NULL,
    "kind" "ActionKind" NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT false,
    "config" JSONB NOT NULL DEFAULT '{}',
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bot_actions_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "bot_actions_bot_id_idx" ON "bot_actions"("bot_id");

-- CreateIndex
CREATE INDEX "bot_actions_kind_idx" ON "bot_actions"("kind");

-- CreateIndex
CREATE UNIQUE INDEX "bot_actions_bot_id_kind_key" ON "bot_actions"("bot_id", "kind");

-- AddForeignKey
ALTER TABLE "bot_actions" ADD CONSTRAINT "bot_actions_bot_id_fkey" FOREIGN KEY ("bot_id") REFERENCES "bots"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Backfill join_notification from existing bots (always-on behavior historically)
INSERT INTO "bot_actions" ("id", "bot_id", "kind", "enabled", "config", "created_at", "updated_at")
SELECT
  gen_random_uuid()::text,
  b."id",
  'join_notification'::"ActionKind",
  true,
  jsonb_build_object(
    'preferredNotificationMethod', b."preferred_notification_method"::text,
    'guildId', b."guild_id",
    'discordChannelId', b."discord_channel_id",
    'telegramBotToken', b."telegram_bot_token",
    'telegramChatId', b."telegram_chat_id",
    'joinMessageTemplate', b."join_message_template"::text
  ),
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "bots" b;

-- Backfill friend_welcome from ExtraTool attachments
INSERT INTO "bot_actions" ("id", "bot_id", "kind", "enabled", "config", "created_at", "updated_at")
SELECT
  gen_random_uuid()::text,
  a."bot_id",
  'friend_welcome'::"ActionKind",
  (a."enabled" AND t."enabled"),
  jsonb_build_object('message', a."message"),
  CURRENT_TIMESTAMP,
  CURRENT_TIMESTAMP
FROM "extra_tool_attachments" a
JOIN "extra_tools" t ON t."id" = a."extra_tool_id"
WHERE t."kind" = 'friend_welcome'
ON CONFLICT ("bot_id", "kind") DO NOTHING;

-- Drop ExtraTool tables/enum
DROP TABLE IF EXISTS "extra_tool_attachments";
DROP TABLE IF EXISTS "extra_tools";
DROP TYPE IF EXISTS "ExtraToolKind";
