-- CreateEnum
CREATE TYPE "JoinMessageTemplate" AS ENUM ('standard', 'legacy');

-- AlterTable
ALTER TABLE "bots" ADD COLUMN "join_message_template" "JoinMessageTemplate" NOT NULL DEFAULT 'standard';
