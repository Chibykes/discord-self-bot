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

  private static isMutating(req: Request) {
    return !["GET", "HEAD", "OPTIONS"].includes(req.method.toUpperCase());
  }

  /** localhost and 127.0.0.1 are the same loopback host for local CSRF checks. */
  private static sameOrigin(actual: URL, expected: URL) {
    if (actual.origin === expected.origin) return true;
    const loopback = new Set(["localhost", "127.0.0.1"]);
    const actualPort = actual.port || (actual.protocol === "https:" ? "443" : "80");
    const expectedPort =
      expected.port || (expected.protocol === "https:" ? "443" : "80");
    return (
      actual.protocol === expected.protocol &&
      actualPort === expectedPort &&
      loopback.has(actual.hostname) &&
      loopback.has(expected.hostname)
    );
  }

  /** Reject cross-site cookie-auth mutations (defense beyond SameSite=lax). */
  private static csrfOk(req: Request) {
    if (!this.isMutating(req)) return true;
    const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
    if (!appUrl) return true;

    let expected: URL;
    try {
      expected = new URL(appUrl);
    } catch {
      return true;
    }

    const origin = req.headers.get("origin");
    if (origin) {
      try {
        return this.sameOrigin(new URL(origin), expected);
      } catch {
        return false;
      }
    }

    const referer = req.headers.get("referer");
    if (!referer) return true;
    try {
      return this.sameOrigin(new URL(referer), expected);
    } catch {
      return false;
    }
  }

  /** Cookie session only — password must not be usable as a Bearer API key. */
  static async guard(req: Request) {
    const token = this.readCookie(
      req.headers.get("cookie") ?? "",
      ADMIN_SESSION_COOKIE
    );
    if (token && (await verifyAdminSessionToken(token))) {
      if (!this.csrfOk(req)) {
        return HttpResponse.error(403, "Invalid request origin");
      }
      return null;
    }

    return HttpResponse.unauthorized();
  }
}
