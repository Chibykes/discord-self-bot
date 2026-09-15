import "server-only";

import { auth } from "@clerk/nextjs/server";
import {
  ClerkSyncError,
  ClerkUsersService,
} from "@/server/services/clerk-users";
import { HttpResponse } from "@/server/utils/http";
import { AppLogger } from "@/server/utils/logger";

export class ClerkUser {
  static async current() {
    const { userId } = await auth();
    if (!userId) return null;
    return ClerkUsersService.ensureLocalUser(userId);
  }

  static async require() {
    try {
      const user = await this.current();
      if (!user) return { user: null, response: HttpResponse.unauthorized() };
      if (user.disabled) {
        return {
          user: null,
          response: HttpResponse.error(403, "Account disabled"),
        };
      }
      return { user, response: null };
    } catch (error) {
      if (error instanceof ClerkSyncError) {
        return {
          user: null,
          response: HttpResponse.error(error.status, error.message),
        };
      }

      AppLogger.error("Failed to sync Clerk user", { error });
      return {
        user: null,
        response: HttpResponse.error(500, "Failed to sync user"),
      };
    }
  }
}
