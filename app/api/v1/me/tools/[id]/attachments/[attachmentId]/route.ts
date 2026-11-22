import { MeExtraToolsController } from "@/server/controllers/me-extra-tools";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string; attachmentId: string }> };

export async function PATCH(req: Request, ctx: RouteContext) {
  const { id, attachmentId } = await ctx.params;
  return MeExtraToolsController.updateAttachment(req, id, attachmentId);
}

export async function DELETE(_req: Request, ctx: RouteContext) {
  const { id, attachmentId } = await ctx.params;
  return MeExtraToolsController.deleteAttachment(id, attachmentId);
}
