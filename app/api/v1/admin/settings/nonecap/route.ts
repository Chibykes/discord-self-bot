import { AdminSettingsController } from "@/server/controllers/admin-settings";
import { AdminAuth } from "@/server/middleware/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const denied = await AdminAuth.guard(req);
  if (denied) return denied;
  return AdminSettingsController.getNonecap();
}

export async function PATCH(req: Request) {
  const denied = await AdminAuth.guard(req);
  if (denied) return denied;
  return AdminSettingsController.updateNonecap(req);
}
