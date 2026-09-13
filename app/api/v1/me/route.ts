import { MeController } from "@/server/controllers/me";

export const dynamic = "force-dynamic";

export function GET() {
  return MeController.getMe();
}
