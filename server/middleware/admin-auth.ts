import "server-only";

import { ADMIN_SESSION_COOKIE } from "@/lib/constants";
import { verifyAdminSessionToken } from "@/lib/admin-auth-edge";
import { HttpResponse } from "@/server/utils/http";

export class AdminAuth {
  private static readCookie(header: string, name: string) {
    const prefix = `${name}=`;
    for (const part of header.split(";")) {
      const trimmed = part.trim();
      if (!trimmed.startsWith(prefix)) continue;
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
    return "";
  }

  /** Cookie session only — password must not be usable as a Bearer API key. */
  static async guard(req: Request) {
    const token = this.readCookie(
      req.headers.get("cookie") ?? "",
      ADMIN_SESSION_COOKIE
    );
    if (token && (await verifyAdminSessionToken(token))) return null;

    return HttpResponse.unauthorized();
  }
}
