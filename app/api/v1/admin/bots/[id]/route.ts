import AdminController from "@/server/controllers/admin";
import { AdminAuth } from "@/server/middleware/admin-auth";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(req: Request, ctx: RouteContext) {
  const denied = await AdminAuth.guard(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  return AdminController.getBot(id);
}

export async function PATCH(req: Request, ctx: RouteContext) {
  const denied = await AdminAuth.guard(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  return AdminController.updateBot(req, id);
}

export async function DELETE(req: Request, ctx: RouteContext) {
  const denied = await AdminAuth.guard(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  return AdminController.deleteBot(id);
}
