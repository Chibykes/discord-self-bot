import { NextResponse } from "next/server";
import type { NextFetchEvent, NextRequest } from "next/server";
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { ADMIN_SESSION_COOKIE } from "@/lib/constants";
import { verifyAdminSessionToken } from "@/lib/admin-auth-edge";
import { isClerkEnabled } from "@/lib/clerk";

const isUserDashboard = createRouteMatcher(["/dashboard(.*)"]);
const isAdminApp = createRouteMatcher(["/admin(.*)"]);
const isAdminLogin = createRouteMatcher(["/admin/login"]);

async function adminGuard(req: NextRequest) {
  if (!isAdminApp(req) || isAdminLogin(req)) return null;

  const token = req.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  const valid = token ? await verifyAdminSessionToken(token) : false;
  if (valid) return null;

  const loginUrl = new URL("/admin/login", req.url);
  loginUrl.searchParams.set("next", req.nextUrl.pathname);
  return NextResponse.redirect(loginUrl);
}

const withClerk = clerkMiddleware(
  async (auth, req) => {
    const redirect = await adminGuard(req);
    if (redirect) return redirect;
    if (isUserDashboard(req)) {
      await auth.protect();
    }
  },
  (_req) => ({
    publishableKey: process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
    secretKey: process.env.CLERK_SECRET_KEY,
    signInUrl: process.env.NEXT_PUBLIC_CLERK_SIGN_IN_URL || "/sign-in",
    signUpUrl: process.env.NEXT_PUBLIC_CLERK_SIGN_UP_URL || "/sign-up",
  }),
);

async function withoutClerk(req: NextRequest) {
  const redirect = await adminGuard(req);
  if (redirect) return redirect;
  if (isUserDashboard(req)) {
    const signIn = new URL("/sign-in", req.url);
    signIn.searchParams.set("redirect_url", req.nextUrl.pathname);
    return NextResponse.redirect(signIn);
  }
  return NextResponse.next();
}

export default function proxy(req: NextRequest, event: NextFetchEvent) {
  if (isClerkEnabled()) return withClerk(req, event);
  return withoutClerk(req);
}

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
