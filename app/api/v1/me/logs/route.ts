import { MeBotsController } from "@/server/controllers/me-bots";

export const dynamic = "force-dynamic";

export function GET(req: Request) {
  return MeBotsController.listLogs(req);
}
