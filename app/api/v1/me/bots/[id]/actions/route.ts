import { MeBotActionsController } from "@/server/controllers/me-bot-actions";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params;
  return MeBotActionsController.listActions(id);
}
