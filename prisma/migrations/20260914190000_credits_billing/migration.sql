-- AlterTable
ALTER TABLE "users" ADD COLUMN "credit_balance" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "bots" ADD COLUMN "auto_renew" BOOLEAN NOT NULL DEFAULT true;

-- CreateIndex
CREATE INDEX "bots_expires_at_idx" ON "bots"("expires_at");

-- CreateEnum
CREATE TYPE "WalletLedgerType" AS ENUM ('deposit', 'bot_create', 'bot_renew', 'admin_adjust', 'refund');

-- CreateEnum
CREATE TYPE "DepositStatus" AS ENUM ('pending', 'success', 'failed');

-- CreateEnum
CREATE TYPE "DepositProvider" AS ENUM ('paystack');

-- CreateTable
CREATE TABLE "wallet_ledger" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "balance_after" INTEGER NOT NULL,
    "type" "WalletLedgerType" NOT NULL,
    "reference" TEXT,
    "bot_id" INTEGER,
    "meta" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "wallet_ledger_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "currency_rates" (
    "code" TEXT NOT NULL,
    "credits_per_unit" DOUBLE PRECISION NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "currency_rates_pkey" PRIMARY KEY ("code")
);

-- CreateTable
CREATE TABLE "deposit_methods" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "provider" "DepositProvider" NOT NULL,
    "fiat_code" TEXT NOT NULL,
    "config" JSONB,
    "is_enabled" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "deposit_methods_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "deposits" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "method_id" TEXT NOT NULL,
    "fiat_code" TEXT NOT NULL,
    "fiat_amount" DOUBLE PRECISION NOT NULL,
    "credits_amount" INTEGER NOT NULL,
    "status" "DepositStatus" NOT NULL DEFAULT 'pending',
    "provider_reference" TEXT NOT NULL,
    "raw_payload" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "deposits_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bot_prices" (
    "id" TEXT NOT NULL DEFAULT 'spinup',
    "credits_per_period" INTEGER NOT NULL,
    "period_days" INTEGER NOT NULL,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "bot_prices_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "wallet_ledger_reference_key" ON "wallet_ledger"("reference");

-- CreateIndex
CREATE INDEX "wallet_ledger_user_id_idx" ON "wallet_ledger"("user_id");

-- CreateIndex
CREATE INDEX "wallet_ledger_created_at_idx" ON "wallet_ledger"("created_at");

-- CreateIndex
CREATE INDEX "wallet_ledger_type_idx" ON "wallet_ledger"("type");

-- CreateIndex
CREATE INDEX "deposit_methods_is_enabled_idx" ON "deposit_methods"("is_enabled");

-- CreateIndex
CREATE UNIQUE INDEX "deposits_provider_reference_key" ON "deposits"("provider_reference");

-- CreateIndex
CREATE INDEX "deposits_user_id_idx" ON "deposits"("user_id");

-- CreateIndex
CREATE INDEX "deposits_status_idx" ON "deposits"("status");

-- CreateIndex
CREATE INDEX "deposits_created_at_idx" ON "deposits"("created_at");

-- AddForeignKey
ALTER TABLE "wallet_ledger" ADD CONSTRAINT "wallet_ledger_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "wallet_ledger" ADD CONSTRAINT "wallet_ledger_bot_id_fkey" FOREIGN KEY ("bot_id") REFERENCES "bots"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deposits" ADD CONSTRAINT "deposits_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "deposits" ADD CONSTRAINT "deposits_method_id_fkey" FOREIGN KEY ("method_id") REFERENCES "deposit_methods"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
