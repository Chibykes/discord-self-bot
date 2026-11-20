import { MeExtraToolsController } from "@/server/controllers/me-extra-tools";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ id: string }> };

export async function POST(req: Request, ctx: RouteContext) {
  const { id } = await ctx.params;
  return MeExtraToolsController.createAttachment(req, id);
}
