import "server-only";

import { WalletLedgerType } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";
import { toStoredCredits } from "@/lib/credits";
import prisma from "@/server/lib/prisma";
import { WalletService } from "@/server/services/wallet";
import { AdminServiceError } from "@/server/types";

const PERIODS = new Set([1, 2, 3]);
const DEFAULT_CREDITS_PER_PERIOD = toStoredCredits(10_000);

export class BillingService {
  static async getBotPrice() {
    const price = await prisma.botPrice.findUnique({ where: { id: "spinup" } });
    if (!price) {
      throw new AdminServiceError(500, "Bot price is not configured");
    }
    return {
      id: price.id,
      creditsPerPeriod: price.creditsPerPeriod,
      periodDays: price.periodDays,
      updatedAt: price.updatedAt.toISOString(),
    };
  }

  static async updateBotPrice(input: {
    creditsPerPeriod?: number;
    periodDays?: number;
  }) {
    if (
      input.creditsPerPeriod !== undefined &&
      (!Number.isInteger(input.creditsPerPeriod) || input.creditsPerPeriod < 1)
    ) {
      throw new AdminServiceError(400, "creditsPerPeriod must be a positive integer");
    }
    if (
      input.periodDays !== undefined &&
      (!Number.isInteger(input.periodDays) || input.periodDays < 1)
    ) {
      throw new AdminServiceError(400, "periodDays must be a positive integer");
    }

    const price = await prisma.botPrice.upsert({
      where: { id: "spinup" },
      create: {
        id: "spinup",
        creditsPerPeriod: input.creditsPerPeriod ?? DEFAULT_CREDITS_PER_PERIOD,
        periodDays: input.periodDays ?? 30,
      },
      update: {
        ...(input.creditsPerPeriod !== undefined
          ? { creditsPerPeriod: input.creditsPerPeriod }
          : {}),
        ...(input.periodDays !== undefined ? { periodDays: input.periodDays } : {}),
      },
    });

    return {
      id: price.id,
      creditsPerPeriod: price.creditsPerPeriod,
      periodDays: price.periodDays,
      updatedAt: price.updatedAt.toISOString(),
    };
  }

  static async listRates() {
    const rates = await prisma.currencyRate.findMany({
      orderBy: { code: "asc" },
    });
    return rates.map((rate) => ({
      code: rate.code,
      creditsPerUnit: rate.creditsPerUnit,
      isActive: rate.isActive,
      updatedAt: rate.updatedAt.toISOString(),
    }));
  }

  static async listActiveRates() {
    const rates = await prisma.currencyRate.findMany({
      where: { isActive: true },
      orderBy: { code: "asc" },
    });
    return rates.map((rate) => ({
      code: rate.code,
      creditsPerUnit: rate.creditsPerUnit,
    }));
  }

  static async upsertRate(input: {
    code: string;
    creditsPerUnit: number;
    isActive?: boolean;
  }) {
    const code = input.code.trim().toUpperCase();
    if (!code) throw new AdminServiceError(400, "code is required");
    if (!Number.isFinite(input.creditsPerUnit) || input.creditsPerUnit <= 0) {
      throw new AdminServiceError(400, "creditsPerUnit must be positive");
    }

    const rate = await prisma.currencyRate.upsert({
      where: { code },
      create: {
        code,
        creditsPerUnit: input.creditsPerUnit,
        isActive: input.isActive ?? true,
      },
      update: {
        creditsPerUnit: input.creditsPerUnit,
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    });

    return {
      code: rate.code,
      creditsPerUnit: rate.creditsPerUnit,
      isActive: rate.isActive,
      updatedAt: rate.updatedAt.toISOString(),
    };
  }

  static async updateRate(
    code: string,
    input: { creditsPerUnit?: number; isActive?: boolean },
  ) {
    const existing = await prisma.currencyRate.findUnique({
      where: { code: code.trim().toUpperCase() },
    });
    if (!existing) throw new AdminServiceError(404, "Rate not found");

    if (
      input.creditsPerUnit !== undefined &&
      (!Number.isFinite(input.creditsPerUnit) || input.creditsPerUnit <= 0)
    ) {
      throw new AdminServiceError(400, "creditsPerUnit must be positive");
    }

    const rate = await prisma.currencyRate.update({
      where: { code: existing.code },
      data: {
        ...(input.creditsPerUnit !== undefined
          ? { creditsPerUnit: input.creditsPerUnit }
          : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      },
    });

    return {
      code: rate.code,
      creditsPerUnit: rate.creditsPerUnit,
      isActive: rate.isActive,
      updatedAt: rate.updatedAt.toISOString(),
    };
  }

  static async deleteRate(code: string) {
    const existing = await prisma.currencyRate.findUnique({
      where: { code: code.trim().toUpperCase() },
    });
    if (!existing) throw new AdminServiceError(404, "Rate not found");
    await prisma.currencyRate.delete({ where: { code: existing.code } });
  }

  static async listDepositMethods(all = false) {
    const methods = await prisma.depositMethod.findMany({
      where: all ? undefined : { isEnabled: true },
      orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }],
    });
    return methods.map((method) => this.serializeMethod(method, all));
  }

  static async createDepositMethod(input: {
    name: string;
    provider: string;
    fiatCode: string;
    config?: Prisma.InputJsonValue;
    isEnabled?: boolean;
    sortOrder?: number;
  }) {
    const name = input.name.trim();
    const provider = input.provider.trim();
    const fiatCode = input.fiatCode.trim().toUpperCase();
    if (!name) throw new AdminServiceError(400, "name is required");
    if (provider !== "paystack") {
      throw new AdminServiceError(400, "provider must be paystack");
    }
    if (!fiatCode) throw new AdminServiceError(400, "fiatCode is required");

    const method = await prisma.depositMethod.create({
      data: {
        name,
        provider: "paystack",
        fiatCode,
        isEnabled: input.isEnabled ?? true,
        sortOrder: input.sortOrder ?? 0,
        ...(input.config !== undefined ? { config: input.config } : {}),
      },
    });
    return this.serializeMethod(method, true);
  }

  static async updateDepositMethod(
    id: string,
    input: {
      name?: string;
      fiatCode?: string;
      config?: Prisma.InputJsonValue;
      isEnabled?: boolean;
      sortOrder?: number;
    },
  ) {
    const existing = await prisma.depositMethod.findUnique({ where: { id } });
    if (!existing) throw new AdminServiceError(404, "Deposit method not found");

    const method = await prisma.depositMethod.update({
      where: { id },
      data: {
        ...(input.name !== undefined ? { name: input.name.trim() } : {}),
        ...(input.fiatCode !== undefined
          ? { fiatCode: input.fiatCode.trim().toUpperCase() }
          : {}),
        ...(input.config !== undefined ? { config: input.config } : {}),
        ...(input.isEnabled !== undefined ? { isEnabled: input.isEnabled } : {}),
        ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
      },
    });
    return this.serializeMethod(method, true);
  }

  static async deleteDepositMethod(id: string) {
    const existing = await prisma.depositMethod.findUnique({ where: { id } });
    if (!existing) throw new AdminServiceError(404, "Deposit method not found");
    await prisma.depositMethod.delete({ where: { id } });
  }

  static async listDeposits(query: {
    status?: string;
    userId?: string;
    limit?: number;
  }) {
    const status = query.status?.trim() ?? "";
    const deposits = await prisma.deposit.findMany({
      where: {
        ...(status && ["pending", "success", "failed"].includes(status)
          ? { status: status as "pending" | "success" | "failed" }
          : {}),
        ...(query.userId ? { userId: query.userId } : {}),
      },
      orderBy: { createdAt: "desc" },
      take: query.limit ?? 50,
      include: {
        user: { select: { name: true, email: true } },
        method: { select: { name: true, provider: true } },
      },
    });

    return deposits.map((deposit) => ({
      id: deposit.id,
      userId: deposit.userId,
      userName: deposit.user.name,
      userEmail: deposit.user.email,
      methodId: deposit.methodId,
      methodName: deposit.method.name,
      provider: deposit.method.provider,
      fiatCode: deposit.fiatCode,
      fiatAmount: deposit.fiatAmount,
      creditsAmount: deposit.creditsAmount,
      status: deposit.status,
      providerReference: deposit.providerReference,
      createdAt: deposit.createdAt.toISOString(),
      updatedAt: deposit.updatedAt.toISOString(),
    }));
  }

  static parsePeriods(value: unknown) {
    const periods = Number(value);
    if (!Number.isInteger(periods) || !PERIODS.has(periods)) {
      throw new AdminServiceError(400, "periods must be 1, 2, or 3");
    }
    return periods;
  }

  static async quoteCreate(periods: number) {
    const parsed = this.parsePeriods(periods);
    const price = await this.getBotPrice();
    return {
      periods: parsed,
      creditsPerPeriod: price.creditsPerPeriod,
      periodDays: price.periodDays,
      totalCredits: parsed * price.creditsPerPeriod,
      totalDays: parsed * price.periodDays,
    };
  }

  static async chargeBotCreate(
    userId: string,
    botId: number,
    periods: number,
    tx?: Prisma.TransactionClient,
  ) {
    const quote = await this.quoteCreate(periods);
    return WalletService.debit(
      userId,
      quote.totalCredits,
      WalletLedgerType.bot_create,
      {
        botId,
        meta: {
          periods: quote.periods,
          creditsPerPeriod: quote.creditsPerPeriod,
          periodDays: quote.periodDays,
        },
        tx,
      },
    );
  }

  static expiresAtFromPeriods(periods: number, periodDays: number, from = new Date()) {
    const expires = new Date(from);
    expires.setUTCDate(expires.getUTCDate() + periods * periodDays);
    return expires;
  }

  static async tryRenew(bot: {
    id: number;
    userId: string | null;
    expiresAt: Date | null;
  }) {
    if (!bot.userId) {
      throw new AdminServiceError(400, "Bot has no owner to charge");
    }

    const price = await this.getBotPrice();

    return prisma.$transaction(async (tx) => {
      const locked = await tx.bot.findUnique({ where: { id: bot.id } });
      if (!locked?.userId) {
        throw new AdminServiceError(400, "Bot has no owner to charge");
      }

      // Another worker already extended past now — treat as success (no double charge).
      if (locked.expiresAt && locked.expiresAt.getTime() > Date.now()) {
        return {
          expiresAt: locked.expiresAt.toISOString(),
          creditsCharged: 0,
          periodDays: price.periodDays,
          alreadyRenewed: true as const,
        };
      }

      const expiresKey = locked.expiresAt?.getTime() ?? 0;
      const reference = `bot_renew:${locked.id}:${expiresKey}`;
      const base =
        locked.expiresAt && locked.expiresAt.getTime() > Date.now()
          ? locked.expiresAt
          : new Date();
      const nextExpires = this.expiresAtFromPeriods(1, price.periodDays, base);

      const debit = await WalletService.debit(
        locked.userId,
        price.creditsPerPeriod,
        WalletLedgerType.bot_renew,
        {
          botId: locked.id,
          reference,
          meta: {
            periodDays: price.periodDays,
            creditsPerPeriod: price.creditsPerPeriod,
            priorExpiresAt: locked.expiresAt?.toISOString() ?? null,
          },
          tx,
        },
      );

      if (debit.idempotent) {
        const fresh = await tx.bot.findUniqueOrThrow({
          where: { id: locked.id },
          select: { expiresAt: true },
        });
        return {
          expiresAt: (fresh.expiresAt ?? nextExpires).toISOString(),
          creditsCharged: 0,
          periodDays: price.periodDays,
          alreadyRenewed: true as const,
        };
      }

      const claimed = await tx.bot.updateMany({
        where: {
          id: locked.id,
          ...(locked.expiresAt
            ? { expiresAt: locked.expiresAt }
            : { expiresAt: null }),
        },
        data: { expiresAt: nextExpires },
      });

      if (claimed.count === 0) {
        // Lost race after debit; ledger reference prevents a second charge.
        const fresh = await tx.bot.findUniqueOrThrow({
          where: { id: locked.id },
          select: { expiresAt: true },
        });
        return {
          expiresAt: (fresh.expiresAt ?? nextExpires).toISOString(),
          creditsCharged: price.creditsPerPeriod,
          periodDays: price.periodDays,
          alreadyRenewed: true as const,
        };
      }

      return {
        expiresAt: nextExpires.toISOString(),
        creditsCharged: price.creditsPerPeriod,
        periodDays: price.periodDays,
        alreadyRenewed: false as const,
      };
    });
  }

  static async publicBilling() {
    const [botPrice, rates, depositMethods] = await Promise.all([
      this.getBotPrice(),
      this.listActiveRates(),
      this.listDepositMethods(false),
    ]);
    return { botPrice, rates, depositMethods };
  }

  private static serializeMethod(
    method: {
      id: string;
      name: string;
      provider: string;
      fiatCode: string;
      config: Prisma.JsonValue;
      isEnabled: boolean;
      sortOrder: number;
      updatedAt: Date;
    },
    includeAdmin: boolean,
  ) {
    const raw =
      method.config &&
      typeof method.config === "object" &&
      !Array.isArray(method.config)
        ? (method.config as Record<string, unknown>)
        : {};

    // Public billing only exposes known-safe keys (channels). Admin gets full config.
    const publicConfig: Record<string, unknown> = {};
    if (Array.isArray(raw.channels)) {
      publicConfig.channels = raw.channels;
    }

    return {
      id: method.id,
      name: method.name,
      provider: method.provider,
      fiatCode: method.fiatCode,
      config: includeAdmin ? raw : publicConfig,
      ...(includeAdmin
        ? {
            isEnabled: method.isEnabled,
            sortOrder: method.sortOrder,
            updatedAt: method.updatedAt.toISOString(),
          }
        : {}),
    };
  }
}
