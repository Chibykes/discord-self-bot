import "server-only";

import { ClerkUser } from "@/server/middleware/clerk-user";
import { AdminUtils } from "@/server/utils/admin";
import { Http } from "@/server/utils/http";

export class MeController {
  static async getMe() {
    const { user, response } = await ClerkUser.require();
    if (!user) return response;

    return Http.json(200, { user: AdminUtils.serializeUser(user) });
  }
}
