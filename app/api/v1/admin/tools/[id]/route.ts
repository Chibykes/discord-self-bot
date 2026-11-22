import { AdminExtraToolsController } from "@/server/controllers/admin-extra-tools";
import { AdminAuth } from "@/server/middleware/admin-auth";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(req: Request, ctx: RouteContext) {
  const denied = await AdminAuth.guard(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  return AdminExtraToolsController.getTool(id);
}

export async function PATCH(req: Request, ctx: RouteContext) {
  const denied = await AdminAuth.guard(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  return AdminExtraToolsController.updateTool(req, id);
}
