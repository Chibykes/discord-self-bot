import "server-only";

import { Http } from "@/server/utils/http";

export default class IndexController {
  static getHealth() {
    return Http.json(200, { status: "ok" });
  }
}
