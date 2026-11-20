import { MeExtraToolsController } from "@/server/controllers/me-extra-tools";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params;
  return MeExtraToolsController.getTool(id);
}

export async function PATCH(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params;
  return MeExtraToolsController.updateTool(req, id);
}
