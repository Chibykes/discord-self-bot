import IndexController from "@/server/controllers";

export const dynamic = "force-dynamic";

export function GET() {
  return IndexController.getHealth();
}
