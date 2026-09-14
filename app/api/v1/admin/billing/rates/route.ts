import { AdminBillingController } from "@/server/controllers/admin-billing";
import { AdminAuth } from "@/server/middleware/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const denied = await AdminAuth.guard(req);
  if (denied) return denied;
  return AdminBillingController.listRates();
}

export async function POST(req: Request) {
  const denied = await AdminAuth.guard(req);
  if (denied) return denied;
  return AdminBillingController.upsertRate(req);
}
