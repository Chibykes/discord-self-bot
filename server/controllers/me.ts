import "server-only";

import { ClerkUser } from "@/server/middleware/clerk-user";
import { AdminUtils } from "@/server/utils/admin";
import { HttpResponse } from "@/server/utils/http";

export class MeController {
  static async getMe() {
    const { user, response } = await ClerkUser.require();
    if (!user) return response;

    return HttpResponse.json(200, { user: AdminUtils.serializeUser(user) });
  }
}
