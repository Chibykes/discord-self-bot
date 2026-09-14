import "server-only";

import { verifyWebhook } from "@clerk/nextjs/webhooks";
import type { NextRequest } from "next/server";
import {
  ClerkSyncError,
  ClerkUsersService,
} from "@/server/services/clerk-users";
import { PaystackService } from "@/server/services/paystack";
import { AdminServiceError } from "@/server/types";
import { HttpResponse } from "@/server/utils/http";
import { AppLogger } from "@/server/utils/logger";

type ClerkName = {
  first_name: string | null;
  last_name: string | null;
  username: string | null;
};

type ClerkEmail = {
  primary_email_address_id: string | null;
  email_addresses: { id: string; email_address: string }[];
};

export class WebhookController {
  private static displayName(input: ClerkName) {
    return (
      [input.first_name, input.last_name].filter(Boolean).join(" ").trim() ||
      input.username ||
      ""
    );
  }

  private static primaryEmail(input: ClerkEmail) {
    const primary = input.email_addresses.find(
      (address) => address.id === input.primary_email_address_id
    );
    return (
      primary?.email_address ?? input.email_addresses[0]?.email_address ?? ""
    );
  }

  static async clerk(req: NextRequest) {
    let evt;
    try {
      evt = await verifyWebhook(req);
    } catch (error) {
      AppLogger.warn("Clerk webhook verification failed", { error });
      return HttpResponse.error(400, "Webhook verification failed");
    }

    try {
      if (evt.type === "user.created" || evt.type === "user.updated") {
        const email = this.primaryEmail(evt.data);
        if (!email) {
          AppLogger.warn("Clerk user webhook missing email", {
            clerkId: evt.data.id,
            type: evt.type,
          });
          return HttpResponse.json(200, { ok: true, skipped: "missing-email" });
        }

        await ClerkUsersService.upsertClerkUser({
          clerkId: evt.data.id,
          email,
          name: this.displayName(evt.data),
        });
      } else if (evt.type === "user.deleted") {
        if (evt.data.id) await ClerkUsersService.disableClerkUser(evt.data.id);
      }

      return HttpResponse.json(200, { ok: true });
    } catch (error) {
      if (error instanceof ClerkSyncError) {
        AppLogger.error("Clerk webhook sync rejected", {
          type: evt.type,
          status: error.status,
          message: error.message,
        });
        return HttpResponse.error(500, error.message);
      }

      AppLogger.error("Clerk webhook sync failed", { type: evt.type, error });
      return HttpResponse.error(500, "Webhook sync failed");
    }
  }

  static async paystack(req: NextRequest) {
    const rawBody = await req.text();
    const signature = req.headers.get("x-paystack-signature");
    try {
      const result = await PaystackService.handleWebhook(rawBody, signature);
      return HttpResponse.json(200, result);
    } catch (error) {
      if (error instanceof AdminServiceError) {
        return HttpResponse.error(error.status, error.message);
      }
      AppLogger.error("Paystack webhook failed", { error });
      return HttpResponse.error(500, "Webhook processing failed");
    }
  }
}
