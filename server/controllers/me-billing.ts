import "server-only";

import { ClerkUser } from "@/server/middleware/clerk-user";
import { BillingService } from "@/server/services/billing";
import { BotService } from "@/server/services/bots";
import { PaystackService } from "@/server/services/paystack";
import { WalletService } from "@/server/services/wallet";
import { GeneralUtils } from "@/server/utils";
import { HttpResponse } from "@/server/utils/http";

export class MeBillingController {
  private static async actor() {
    const { user, response } = await ClerkUser.require();
    if (!user) return { user: null, response };
    return { user, response: null };
  }

  static async getWallet() {
    const { user, response } = await this.actor();
    if (!user) return response;
    return HttpResponse.send(200, async () => ({
      balance: await WalletService.getBalance(user.id),
      ledger: await WalletService.listLedger(user.id, 50),
    }));
  }

  static async getBilling() {
    const { user, response } = await this.actor();
    if (!user) return response;
    return HttpResponse.send(200, async () => ({
      balance: await WalletService.getBalance(user.id),
      ...(await BillingService.publicBilling()),
    }));
  }

  static async createDeposit(req: Request) {
    const { user, response } = await this.actor();
    if (!user) return response;
    if (user.disabled) {
      return HttpResponse.error(403, "Account is disabled");
    }
    const input = await GeneralUtils.readJson(req);
    return HttpResponse.send(201, async () => ({
      deposit: await PaystackService.initializeDeposit({
        userId: user.id,
        email: user.email,
        methodId: GeneralUtils.text(input.methodId),
        fiatAmount: Number(input.fiatAmount),
      }),
    }));
  }

  static async verifyDeposit(req: Request) {
    const { user, response } = await this.actor();
    if (!user) return response;
    if (user.disabled) {
      return HttpResponse.error(403, "Account is disabled");
    }
    const input = await GeneralUtils.readJson(req);
    const reference =
      GeneralUtils.text(input.reference) || GeneralUtils.text(input.trxref);
    return HttpResponse.send(200, async () => ({
      deposit: await PaystackService.verifyDepositForUser(user.id, reference),
    }));
  }

  static async renewBot(id: string) {
    const { user, response } = await this.actor();
    if (!user) return response;
    return HttpResponse.send(200, async () => ({
      bot: await BotService.renew(
        { role: "user", userId: user.id },
        Number(id),
      ),
    }));
  }
}
