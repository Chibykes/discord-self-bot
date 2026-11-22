import { AdminBotActionsController } from "@/server/controllers/admin-bot-actions";
import { AdminAuth } from "@/server/middleware/admin-auth";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string; kind: string }> };

export async function PUT(req: Request, ctx: RouteContext) {
  const denied = await AdminAuth.guard(req);
  if (denied) return denied;
  const { id, kind } = await ctx.params;
  return AdminBotActionsController.upsertAction(req, id, kind);
}
