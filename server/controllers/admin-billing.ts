import "server-only";

import { LogLevel } from "@/generated/prisma/enums";
import { BillingService } from "@/server/services/billing";
import { WalletService } from "@/server/services/wallet";
import { toStoredCredits } from "@/lib/credits";
import prisma from "@/server/lib/prisma";
import { AdminServiceError } from "@/server/types";
import { GeneralUtils } from "@/server/utils";
import { HttpResponse } from "@/server/utils/http";
import { RateLimit } from "@/server/utils/rate-limit";

export class AdminBillingController {
  static listRates() {
    return HttpResponse.send(200, async () => ({
      rates: await BillingService.listRates(),
    }));
  }

  static async upsertRate(req: Request) {
    const input = await GeneralUtils.readJson(req);
    return HttpResponse.send(201, async () => ({
      rate: await BillingService.upsertRate({
        code: GeneralUtils.text(input.code),
        creditsPerUnit: Number(input.creditsPerUnit),
        ...(typeof input.isActive === "boolean"
          ? { isActive: input.isActive }
          : {}),
      }),
    }));
  }

  static async updateRate(req: Request, code: string) {
    const input = await GeneralUtils.readJson(req);
    return HttpResponse.send(200, async () => ({
      rate: await BillingService.updateRate(code, {
        ...(input.creditsPerUnit !== undefined
          ? { creditsPerUnit: Number(input.creditsPerUnit) }
          : {}),
        ...(typeof input.isActive === "boolean"
          ? { isActive: input.isActive }
          : {}),
      }),
    }));
  }

  static deleteRate(code: string) {
    return HttpResponse.send(204, async () => {
      await BillingService.deleteRate(code);
    });
  }

  static listDepositMethods() {
    return HttpResponse.send(200, async () => ({
      methods: await BillingService.listDepositMethods(true),
    }));
  }

  static async createDepositMethod(req: Request) {
    const input = await GeneralUtils.readJson(req);
    return HttpResponse.send(201, async () => ({
      method: await BillingService.createDepositMethod({
        name: GeneralUtils.text(input.name),
        provider: GeneralUtils.text(input.provider) || "paystack",
        fiatCode: GeneralUtils.text(input.fiatCode),
        ...(input.config !== undefined
          ? { config: input.config as object }
          : {}),
        ...(typeof input.isEnabled === "boolean"
          ? { isEnabled: input.isEnabled }
          : {}),
        ...(input.sortOrder !== undefined
          ? { sortOrder: Number(input.sortOrder) }
          : {}),
      }),
    }));
  }

  static async updateDepositMethod(req: Request, id: string) {
    const input = await GeneralUtils.readJson(req);
    return HttpResponse.send(200, async () => ({
      method: await BillingService.updateDepositMethod(id, {
        ...(input.name !== undefined
          ? { name: GeneralUtils.text(input.name) }
          : {}),
        ...(input.fiatCode !== undefined
          ? { fiatCode: GeneralUtils.text(input.fiatCode) }
          : {}),
        ...(input.config !== undefined
          ? { config: input.config as object }
          : {}),
        ...(typeof input.isEnabled === "boolean"
          ? { isEnabled: input.isEnabled }
          : {}),
        ...(input.sortOrder !== undefined
          ? { sortOrder: Number(input.sortOrder) }
          : {}),
      }),
    }));
  }

  static deleteDepositMethod(id: string) {
    return HttpResponse.send(204, async () => {
      await BillingService.deleteDepositMethod(id);
    });
  }

  static getBotPrice() {
    return HttpResponse.send(200, async () => ({
      botPrice: await BillingService.getBotPrice(),
    }));
  }

  static async updateBotPrice(req: Request) {
    const input = await GeneralUtils.readJson(req);
    return HttpResponse.send(200, async () => ({
      botPrice: await BillingService.updateBotPrice({
        ...(input.creditsPerPeriod !== undefined
          ? { creditsPerPeriod: toStoredCredits(Number(input.creditsPerPeriod)) }
          : {}),
        ...(input.periodDays !== undefined
          ? { periodDays: Number(input.periodDays) }
          : {}),
      }),
    }));
  }

  static listDeposits(req: Request) {
    const query = new URL(req.url).searchParams;
    return HttpResponse.send(200, async () => ({
      deposits: await BillingService.listDeposits({
        status: GeneralUtils.text(query.get("status")),
        userId: GeneralUtils.text(query.get("userId")),
        limit: GeneralUtils.clampLimit(query.get("limit")),
      }),
    }));
  }

  static async adjust(req: Request) {
    const input = await GeneralUtils.readJson(req);
    const clientKey = RateLimit.clientKey(req, "admin-adjust");
    return HttpResponse.send(200, async () => {
      const userId = GeneralUtils.text(input.userId);
      if (!userId) throw new AdminServiceError(400, "userId is required");

      const rawAmount = Number(input.amount);
      if (!Number.isFinite(rawAmount) || rawAmount === 0) {
        throw new AdminServiceError(400, "amount must be a non-zero number");
      }

      let amount: number;
      try {
        amount = toStoredCredits(rawAmount);
      } catch {
        throw new AdminServiceError(400, "amount is invalid");
      }
      if (amount === 0) {
        throw new AdminServiceError(400, "amount too small after rounding");
      }

      const note = GeneralUtils.text(input.note);
      const result = await WalletService.adjust(userId, amount, {
        note: note || null,
        source: "admin_billing_adjust",
        clientKey,
      });
      await prisma.activityLog.create({
        data: {
          level: LogLevel.info,
          message: `Admin wallet adjust ${amount > 0 ? "+" : ""}${amount} for user ${userId}${
            note ? ` (${note})` : ""
          }`,
          userId,
        },
      });
      return {
        balance: result.balance,
        ledgerId: result.ledgerId,
        reference: result.reference ?? null,
      };
    });
  }
}
