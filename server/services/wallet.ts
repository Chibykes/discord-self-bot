import "server-only";

import { WalletLedgerType } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";
import prisma from "@/server/lib/prisma";
import { AdminServiceError } from "@/server/types";

type Tx = Prisma.TransactionClient;

export class WalletService {
  static async getBalance(userId: string) {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { creditBalance: true },
    });
    if (!user) throw new AdminServiceError(404, "User not found");
    return user.creditBalance;
  }

  static async listLedger(userId: string, limit = 50) {
    const entries = await prisma.walletLedger.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: Math.min(Math.max(limit, 1), 200),
    });
    return entries.map((entry) => ({
      id: entry.id,
      amount: entry.amount,
      balanceAfter: entry.balanceAfter,
      type: entry.type,
      reference: entry.reference,
      botId: entry.botId,
      meta: entry.meta,
      createdAt: entry.createdAt.toISOString(),
    }));
  }

  static async credit(
    userId: string,
    amount: number,
    type: WalletLedgerType,
    options: {
      reference?: string;
      botId?: number;
      meta?: Prisma.InputJsonValue;
      tx?: Tx;
    } = {},
  ) {
    if (!Number.isInteger(amount) || amount <= 0) {
      throw new AdminServiceError(400, "Credit amount must be a positive integer");
    }

    const run = async (tx: Tx) => {
      if (options.reference) {
        const existing = await tx.walletLedger.findUnique({
          where: { reference: options.reference },
        });
        if (existing) {
          return {
            balance: existing.balanceAfter,
            ledgerId: existing.id,
            idempotent: true as const,
          };
        }
      }

      const found = await tx.user.findUnique({
        where: { id: userId },
        select: { id: true },
      });
      if (!found) throw new AdminServiceError(404, "User not found");

      const user = await tx.user.update({
        where: { id: userId },
        data: { creditBalance: { increment: amount } },
        select: { creditBalance: true },
      });

      const ledger = await tx.walletLedger.create({
        data: {
          userId,
          amount,
          balanceAfter: user.creditBalance,
          type,
          ...(options.reference ? { reference: options.reference } : {}),
          ...(options.botId !== undefined ? { botId: options.botId } : {}),
          ...(options.meta !== undefined ? { meta: options.meta } : {}),
        },
      });

      return {
        balance: user.creditBalance,
        ledgerId: ledger.id,
        idempotent: false as const,
      };
    };

    try {
      if (options.tx) return await run(options.tx);
      return await prisma.$transaction(run);
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2002" &&
        options.reference
      ) {
        const existing = await prisma.walletLedger.findUnique({
          where: { reference: options.reference },
        });
        if (existing) {
          return {
            balance: existing.balanceAfter,
            ledgerId: existing.id,
            idempotent: true as const,
          };
        }
      }
      throw error;
    }
  }

  static async debit(
    userId: string,
    amount: number,
    type: WalletLedgerType,
    options: {
      reference?: string;
      botId?: number;
      meta?: Prisma.InputJsonValue;
      tx?: Tx;
    } = {},
  ) {
    if (!Number.isInteger(amount) || amount <= 0) {
      throw new AdminServiceError(400, "Debit amount must be a positive integer");
    }

    const run = async (tx: Tx) => {
      if (options.reference) {
        const existing = await tx.walletLedger.findUnique({
          where: { reference: options.reference },
        });
        if (existing) {
          return {
            balance: existing.balanceAfter,
            ledgerId: existing.id,
            idempotent: true as const,
          };
        }
      }

      const updated = await tx.user.updateMany({
        where: { id: userId, creditBalance: { gte: amount } },
        data: { creditBalance: { decrement: amount } },
      });
      if (updated.count === 0) {
        const user = await tx.user.findUnique({
          where: { id: userId },
          select: { id: true, creditBalance: true },
        });
        if (!user) throw new AdminServiceError(404, "User not found");
        throw new AdminServiceError(402, "Insufficient credits");
      }

      const user = await tx.user.findUniqueOrThrow({
        where: { id: userId },
        select: { creditBalance: true },
      });

      const ledger = await tx.walletLedger.create({
        data: {
          userId,
          amount: -amount,
          balanceAfter: user.creditBalance,
          type,
          ...(options.reference ? { reference: options.reference } : {}),
          ...(options.botId !== undefined ? { botId: options.botId } : {}),
          ...(options.meta !== undefined ? { meta: options.meta } : {}),
        },
      });

      return {
        balance: user.creditBalance,
        ledgerId: ledger.id,
        idempotent: false as const,
      };
    };

    if (options.tx) return run(options.tx);
    return prisma.$transaction(run);
  }

  static async adjust(
    userId: string,
    amount: number,
    meta?: Prisma.InputJsonValue,
  ) {
    if (!Number.isInteger(amount) || amount === 0) {
      throw new AdminServiceError(400, "Adjust amount must be a non-zero integer");
    }
    const reference = `admin_adjust:${userId}:${Date.now()}:${amount}`;
    if (amount > 0) {
      const result = await this.credit(userId, amount, WalletLedgerType.admin_adjust, {
        meta,
        reference,
      });
      return { ...result, reference };
    }
    const result = await this.debit(userId, Math.abs(amount), WalletLedgerType.admin_adjust, {
      meta,
      reference,
    });
    return { ...result, reference };
  }
}
