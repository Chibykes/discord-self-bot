import "server-only";

import { HttpResponse } from "@/server/utils/http";

export default class IndexController {
  static getHealth() {
    return HttpResponse.json(200, { status: "ok" });
  }
}
