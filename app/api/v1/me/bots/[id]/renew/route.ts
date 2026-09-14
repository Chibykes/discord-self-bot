import { MeBotsController } from "@/server/controllers/me-bots";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(_req: Request, ctx: RouteContext) {
  const { id } = await ctx.params;
  return MeBotsController.renewBot(id);
}
