ALTER TABLE "bots" ADD COLUMN "discord_user_id" TEXT;
ALTER TABLE "bots" ADD COLUMN "discord_username" TEXT;
ALTER TABLE "bots" ADD COLUMN "discord_display_name" TEXT;

CREATE INDEX "bots_discord_user_id_idx" ON "bots"("discord_user_id");
CREATE INDEX "bots_discord_username_idx" ON "bots"("discord_username");
