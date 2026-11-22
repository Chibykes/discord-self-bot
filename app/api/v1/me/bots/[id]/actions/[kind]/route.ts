import { MeBotActionsController } from "@/server/controllers/me-bot-actions";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string; kind: string }> };

export async function PUT(req: Request, ctx: RouteContext) {
  const { id, kind } = await ctx.params;
  return MeBotActionsController.upsertAction(req, id, kind);
}
