import { AdminExtraToolsController } from "@/server/controllers/admin-extra-tools";
import { AdminAuth } from "@/server/middleware/admin-auth";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string; attachmentId: string }> };

export async function PATCH(req: Request, ctx: RouteContext) {
  const denied = await AdminAuth.guard(req);
  if (denied) return denied;
  const { id, attachmentId } = await ctx.params;
  return AdminExtraToolsController.updateAttachment(req, id, attachmentId);
}

export async function DELETE(req: Request, ctx: RouteContext) {
  const denied = await AdminAuth.guard(req);
  if (denied) return denied;
  const { id, attachmentId } = await ctx.params;
  return AdminExtraToolsController.deleteAttachment(id, attachmentId);
}
