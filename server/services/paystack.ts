import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";
import { DepositProvider, DepositStatus, WalletLedgerType } from "@/generated/prisma/enums";
import { fiatToStoredCredits } from "@/lib/credits";
import prisma from "@/server/lib/prisma";
import { WalletService } from "@/server/services/wallet";
import { AdminServiceError } from "@/server/types";
import { AppLogger } from "@/server/utils/logger";

type PaystackInitResponse = {
  status: boolean;
  message: string;
  data?: {
    authorization_url: string;
    access_code: string;
    reference: string;
  };
};

type PaystackVerifyResponse = {
  status: boolean;
  message: string;
  data?: {
    status?: string;
    reference?: string;
    amount?: number;
    currency?: string;
    gateway_response?: string;
  };
};

export class PaystackService {
  private static secretKey() {
    const key = process.env.PAYSTACK_SECRET_KEY?.trim() ?? "";
    if (!key) throw new AdminServiceError(500, "PAYSTACK_SECRET_KEY is not set");
    return key;
  }

  private static webhookSecret() {
    return (
      process.env.PAYSTACK_WEBHOOK_SECRET?.trim() ||
      process.env.PAYSTACK_SECRET_KEY?.trim() ||
      ""
    );
  }

  private static publicKey() {
    return process.env.PAYSTACK_PUBLIC_KEY?.trim() ?? "";
  }

  private static appUrl() {
    return (
      process.env.NEXT_PUBLIC_APP_URL?.trim().replace(/\/$/, "") ||
      "http://localhost:3000"
    );
  }

  private static assertPaidMatchesDeposit(
    deposit: { fiatAmount: number; fiatCode: string },
    paid: { amount?: number; currency?: string; reference: string },
  ) {
    const paidKobo = Number(paid.amount);
    const expectedKobo = Math.round(deposit.fiatAmount * 100);
    if (Number.isFinite(paidKobo) && paidKobo < expectedKobo) {
      AppLogger.warn("Paystack amount mismatch", {
        reference: paid.reference,
        paidKobo,
        expectedKobo,
      });
      throw new AdminServiceError(409, "Paid amount does not match deposit");
    }

    const currency = (paid.currency ?? "").toUpperCase();
    if (currency && currency !== deposit.fiatCode.toUpperCase()) {
      AppLogger.warn("Paystack currency mismatch", {
        reference: paid.reference,
        paidCurrency: currency,
        expectedCurrency: deposit.fiatCode,
      });
      throw new AdminServiceError(409, "Paid currency does not match deposit");
    }
  }

  static verifySignature(rawBody: string, signature: string | null) {
    const secret = this.webhookSecret();
    if (!secret || !signature) return false;
    const hash = createHmac("sha512", secret).update(rawBody).digest("hex");
    const left = Buffer.from(hash);
    const right = Buffer.from(signature);
    if (left.length !== right.length) return false;
    return timingSafeEqual(left, right);
  }

  static async initializeDeposit(input: {
    userId: string;
    email: string;
    methodId: string;
    fiatAmount: number;
  }) {
    const fiatAmount = Number(input.fiatAmount);
    if (!Number.isFinite(fiatAmount) || fiatAmount < 100) {
      throw new AdminServiceError(400, "fiatAmount must be at least 100");
    }

    const method = await prisma.depositMethod.findFirst({
      where: {
        id: input.methodId,
        isEnabled: true,
        provider: DepositProvider.paystack,
      },
    });
    if (!method) throw new AdminServiceError(404, "Deposit method not found");

    const rate = await prisma.currencyRate.findFirst({
      where: { code: method.fiatCode, isActive: true },
    });
    if (!rate) {
      throw new AdminServiceError(400, `No active rate for ${method.fiatCode}`);
    }

    const creditsAmount = fiatToStoredCredits(fiatAmount, rate.creditsPerUnit);
    if (creditsAmount < 1) {
      throw new AdminServiceError(400, "Deposit would yield zero credits");
    }

    const reference = `dep_${input.userId.slice(0, 8)}_${Date.now()}`;
    const deposit = await prisma.deposit.create({
      data: {
        userId: input.userId,
        methodId: method.id,
        fiatCode: method.fiatCode,
        fiatAmount,
        creditsAmount,
        status: DepositStatus.pending,
        providerReference: reference,
      },
    });

    const response = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${this.secretKey()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: input.email,
        amount: Math.round(fiatAmount * 100),
        currency: method.fiatCode,
        reference,
        callback_url: `${this.appUrl()}/dashboard/account`,
        metadata: {
          depositId: deposit.id,
          userId: input.userId,
          creditsAmount,
        },
      }),
    });

    const payload = (await response.json()) as PaystackInitResponse;
    if (!response.ok || !payload.status || !payload.data) {
      await prisma.deposit.update({
        where: { id: deposit.id },
        data: { status: DepositStatus.failed, rawPayload: payload as object },
      });
      throw new AdminServiceError(
        502,
        payload.message || "Paystack initialize failed",
      );
    }

    await prisma.deposit.update({
      where: { id: deposit.id },
      data: { rawPayload: payload as object },
    });

    return {
      depositId: deposit.id,
      reference: payload.data.reference,
      authorizationUrl: payload.data.authorization_url,
      accessCode: payload.data.access_code,
      fiatAmount,
      creditsAmount,
      fiatCode: method.fiatCode,
      publicKey: this.publicKey(),
    };
  }

  /** Credit wallet from a successful Paystack charge. Idempotent on reference. */
  static async fulfillDeposit(
    reference: string,
    rawPayload?: object,
  ): Promise<{
    ok: true;
    credited: number;
    reference: string;
    balance: number;
    alreadyCredited: boolean;
  }> {
    const deposit = await prisma.deposit.findUnique({
      where: { providerReference: reference },
    });
    if (!deposit) {
      throw new AdminServiceError(404, "Deposit not found");
    }
    if (deposit.status === DepositStatus.success) {
      const balance = await WalletService.getBalance(deposit.userId);
      return {
        ok: true,
        credited: deposit.creditsAmount,
        reference,
        balance,
        alreadyCredited: true,
      };
    }
    if (deposit.status === DepositStatus.failed) {
      throw new AdminServiceError(409, "Deposit already marked failed");
    }

    const result = await prisma.$transaction(async (tx) => {
      const locked = await tx.deposit.findUnique({
        where: { id: deposit.id },
      });
      if (!locked) throw new AdminServiceError(404, "Deposit not found");
      if (locked.status === DepositStatus.success) {
        return {
          credited: locked.creditsAmount,
          balance: await tx.user
            .findUniqueOrThrow({
              where: { id: locked.userId },
              select: { creditBalance: true },
            })
            .then((u) => u.creditBalance),
          alreadyCredited: true,
        };
      }

      const credit = await WalletService.credit(
        locked.userId,
        locked.creditsAmount,
        WalletLedgerType.deposit,
        {
          reference: locked.providerReference,
          meta: {
            depositId: locked.id,
            fiatAmount: locked.fiatAmount,
            fiatCode: locked.fiatCode,
          },
          tx,
        },
      );

      await tx.deposit.update({
        where: { id: locked.id },
        data: {
          status: DepositStatus.success,
          ...(rawPayload ? { rawPayload: rawPayload as object } : {}),
        },
      });

      return {
        credited: locked.creditsAmount,
        balance: credit.balance,
        alreadyCredited: credit.idempotent === true,
      };
    });

    return {
      ok: true,
      credited: result.credited,
      reference,
      balance: result.balance,
      alreadyCredited: result.alreadyCredited,
    };
  }

  /**
   * Client redirect callback path: verify with Paystack API, then credit.
   * Does not rely on webhooks.
   */
  static async verifyDepositForUser(userId: string, referenceRaw: string) {
    const reference = referenceRaw.trim();
    if (!reference) throw new AdminServiceError(400, "reference is required");

    const deposit = await prisma.deposit.findUnique({
      where: { providerReference: reference },
    });
    if (!deposit || deposit.userId !== userId) {
      throw new AdminServiceError(404, "Deposit not found");
    }
    if (deposit.status === DepositStatus.success) {
      const balance = await WalletService.getBalance(userId);
      return {
        ok: true as const,
        status: "success" as const,
        credited: deposit.creditsAmount,
        reference,
        balance,
        alreadyCredited: true,
      };
    }

    const response = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`,
      {
        method: "GET",
        headers: { Authorization: `Bearer ${this.secretKey()}` },
        cache: "no-store",
      },
    );
    const payload = (await response.json()) as PaystackVerifyResponse;
    if (!response.ok || !payload.status || !payload.data) {
      throw new AdminServiceError(
        502,
        payload.message || "Paystack verify failed",
      );
    }

    const payStatus = payload.data.status?.toLowerCase() ?? "";
    if (payStatus !== "success") {
      if (payStatus === "failed" || payStatus === "abandoned") {
        await prisma.deposit.update({
          where: { id: deposit.id },
          data: { status: DepositStatus.failed, rawPayload: payload as object },
        });
      }
      throw new AdminServiceError(
        402,
        payload.data.gateway_response ||
          `Payment not successful (${payStatus || "unknown"})`,
      );
    }

    const paidKobo = Number(payload.data.amount);
    this.assertPaidMatchesDeposit(deposit, {
      amount: paidKobo,
      currency: payload.data.currency,
      reference,
    });

    const fulfilled = await this.fulfillDeposit(reference, payload as object);
    return {
      ok: true as const,
      status: "success" as const,
      credited: fulfilled.credited,
      reference: fulfilled.reference,
      balance: fulfilled.balance,
      alreadyCredited: fulfilled.alreadyCredited,
    };
  }

  static async handleWebhook(rawBody: string, signature: string | null) {
    if (!this.verifySignature(rawBody, signature)) {
      throw new AdminServiceError(400, "Invalid Paystack signature");
    }

    let event: {
      event?: string;
      data?: {
        reference?: string;
        status?: string;
        amount?: number;
        currency?: string;
        metadata?: Record<string, unknown>;
      };
    };
    try {
      event = JSON.parse(rawBody) as typeof event;
    } catch {
      throw new AdminServiceError(400, "Invalid webhook payload");
    }

    if (event.event !== "charge.success") {
      return { ok: true, skipped: event.event ?? "unknown" };
    }

    const reference = event.data?.reference?.trim() ?? "";
    if (!reference) throw new AdminServiceError(400, "Missing reference");
    if (event.data?.status !== "success") {
      return { ok: true, skipped: "not-success" };
    }

    const deposit = await prisma.deposit.findUnique({
      where: { providerReference: reference },
    });
    if (!deposit) {
      AppLogger.warn("Paystack webhook for unknown deposit", { reference });
      return { ok: true, skipped: "unknown-deposit" };
    }

    try {
      this.assertPaidMatchesDeposit(deposit, {
        amount: event.data?.amount,
        currency: event.data?.currency,
        reference,
      });
      const result = await this.fulfillDeposit(reference, event as object);
      return {
        ok: true,
        credited: result.credited,
        reference,
        alreadyCredited: result.alreadyCredited,
      };
    } catch (error) {
      if (error instanceof AdminServiceError && error.status === 409) {
        return { ok: true, skipped: "amount-or-currency-mismatch" };
      }
      throw error;
    }
  }
}
