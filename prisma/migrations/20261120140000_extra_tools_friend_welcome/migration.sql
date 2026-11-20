-- CreateEnum
CREATE TYPE "ExtraToolKind" AS ENUM ('friend_welcome');

-- CreateTable
CREATE TABLE "extra_tools" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "kind" "ExtraToolKind" NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "extra_tools_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "extra_tool_attachments" (
    "id" TEXT NOT NULL,
    "extra_tool_id" TEXT NOT NULL,
    "bot_id" INTEGER NOT NULL,
    "message" TEXT NOT NULL,
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "extra_tool_attachments_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "extra_tools_user_id_idx" ON "extra_tools"("user_id");

-- CreateIndex
CREATE INDEX "extra_tools_kind_idx" ON "extra_tools"("kind");

-- CreateIndex
CREATE UNIQUE INDEX "extra_tools_user_id_kind_key" ON "extra_tools"("user_id", "kind");

-- CreateIndex
CREATE INDEX "extra_tool_attachments_bot_id_idx" ON "extra_tool_attachments"("bot_id");

-- CreateIndex
CREATE UNIQUE INDEX "extra_tool_attachments_extra_tool_id_bot_id_key" ON "extra_tool_attachments"("extra_tool_id", "bot_id");

-- AddForeignKey
ALTER TABLE "extra_tools" ADD CONSTRAINT "extra_tools_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extra_tool_attachments" ADD CONSTRAINT "extra_tool_attachments_extra_tool_id_fkey" FOREIGN KEY ("extra_tool_id") REFERENCES "extra_tools"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "extra_tool_attachments" ADD CONSTRAINT "extra_tool_attachments_bot_id_fkey" FOREIGN KEY ("bot_id") REFERENCES "bots"("id") ON DELETE CASCADE ON UPDATE CASCADE;
