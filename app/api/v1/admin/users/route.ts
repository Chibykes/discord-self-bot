import AdminController from "@/server/controllers/admin";
import { AdminAuth } from "@/server/middleware/admin-auth";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const denied = await AdminAuth.guard(req);
  if (denied) return denied;
  return AdminController.listUsers(req);
}

export async function POST(req: Request) {
  const denied = await AdminAuth.guard(req);
  if (denied) return denied;
  return AdminController.createUser(req);
}
