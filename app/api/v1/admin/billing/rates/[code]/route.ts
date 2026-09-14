import { AdminBillingController } from "@/server/controllers/admin-billing";
import { AdminAuth } from "@/server/middleware/admin-auth";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ code: string }> };

export async function PATCH(req: Request, ctx: RouteContext) {
  const denied = await AdminAuth.guard(req);
  if (denied) return denied;
  const { code } = await ctx.params;
  return AdminBillingController.updateRate(req, code);
}

export async function DELETE(req: Request, ctx: RouteContext) {
  const denied = await AdminAuth.guard(req);
  if (denied) return denied;
  const { code } = await ctx.params;
  return AdminBillingController.deleteRate(code);
}
