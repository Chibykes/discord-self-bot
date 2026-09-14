import { MeBillingController } from "@/server/controllers/me-billing";

export const dynamic = "force-dynamic";

export function GET() {
  return MeBillingController.getBilling();
}
