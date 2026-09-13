import "server-only";

import { timingSafeEqual } from "node:crypto";
import { ADMIN_SESSION_COOKIE } from "@/lib/constants";
import { verifyAdminSessionToken } from "@/lib/admin-auth-edge";
import { HttpResponse } from "@/server/utils/http";

export class AdminAuth {
  private static safeEqual(left: string, right: string) {
    const a = Buffer.from(left);
    const b = Buffer.from(right);
    if (a.length !== b.length) return false;
    return timingSafeEqual(a, b);
  }

  private static readCookie(header: string, name: string) {
    const prefix = `${name}=`;
    for (const part of header.split(";")) {
      const trimmed = part.trim();
      if (!trimmed.startsWith(prefix)) continue;
      return decodeURIComponent(trimmed.slice(prefix.length));
    }
    return "";
  }

  static async guard(req: Request) {
    const expected = process.env.ADMIN_LOGIN_PASSWORD ?? "";
    const header = req.headers.get("authorization") ?? "";
    const bearer = header.startsWith("Bearer ")
      ? header.slice("Bearer ".length)
      : "";

    if (expected && bearer && this.safeEqual(bearer, expected)) return null;

    const token = this.readCookie(
      req.headers.get("cookie") ?? "",
      ADMIN_SESSION_COOKIE
    );
    if (token && (await verifyAdminSessionToken(token))) return null;

    return HttpResponse.unauthorized();
  }
}
