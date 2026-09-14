import type { NextRequest } from "next/server";
import { WebhookController } from "@/server/controllers/webhooks";

export const dynamic = "force-dynamic";

export function POST(req: NextRequest) {
  return WebhookController.paystack(req);
}
