import { MeBotsController } from "@/server/controllers/me-bots";

export const dynamic = "force-dynamic";

export function GET(req: Request) {
  return MeBotsController.listBots(req);
}

export function POST(req: Request) {
  return MeBotsController.createBot(req);
}
