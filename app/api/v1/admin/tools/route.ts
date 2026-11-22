import { AdminExtraToolsController } from "@/server/controllers/admin-extra-tools";
import { AdminAuth } from "@/server/middleware/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const denied = await AdminAuth.guard(req);
  if (denied) return denied;
  return AdminExtraToolsController.listTools(req);
}

export async function POST(req: Request) {
  const denied = await AdminAuth.guard(req);
  if (denied) return denied;
  return AdminExtraToolsController.createTool(req);
}
