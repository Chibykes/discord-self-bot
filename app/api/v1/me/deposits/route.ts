import { MeBillingController } from "@/server/controllers/me-billing";

export const dynamic = "force-dynamic";

export function POST(req: Request) {
  return MeBillingController.createDeposit(req);
}
