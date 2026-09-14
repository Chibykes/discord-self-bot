import { MeBotsController } from "@/server/controllers/me-bots";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function GET(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params;
  return MeBotsController.getBot(id);
}

export async function PATCH(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params;
  return MeBotsController.updateBot(req, id);
}
