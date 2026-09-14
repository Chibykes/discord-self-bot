import { AdminBillingController } from "@/server/controllers/admin-billing";
import { AdminAuth } from "@/server/middleware/admin-auth";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function PATCH(req: Request, ctx: RouteContext) {
  const denied = await AdminAuth.guard(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  return AdminBillingController.updateDepositMethod(req, id);
}

export async function DELETE(req: Request, ctx: RouteContext) {
  const denied = await AdminAuth.guard(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  return AdminBillingController.deleteDepositMethod(id);
}
