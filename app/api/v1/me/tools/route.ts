import { MeExtraToolsController } from "@/server/controllers/me-extra-tools";

export const dynamic = "force-dynamic";

export function GET(req: Request) {
  return MeExtraToolsController.listTools(req);
}

export function POST(req: Request) {
  return MeExtraToolsController.createTool(req);
}
