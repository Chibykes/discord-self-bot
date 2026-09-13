import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { clerkMiddleware, createRouteMatcher } from "@clerk/nextjs/server";
import { ADMIN_SESSION_COOKIE } from "@/lib/constants";
import { verifyAdminSessionToken } from "@/lib/admin-auth-edge";

const isUserDashboard = createRouteMatcher(["/dashboard(.*)"]);
const isAdminApp = createRouteMatcher(["/admin(.*)"]);
const isAdminLogin = createRouteMatcher(["/admin/login"]);

const hasClerkKeys =
  Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) &&
  Boolean(process.env.CLERK_SECRET_KEY);

async function adminGuard(req: NextRequest) {
  if (!isAdminApp(req) || isAdminLogin(req)) return null;

  const token = req.cookies.get(ADMIN_SESSION_COOKIE)?.value;
  const valid = token ? await verifyAdminSessionToken(token) : false;
  if (valid) return null;

  const loginUrl = new URL("/admin/login", req.url);
  loginUrl.searchParams.set("next", req.nextUrl.pathname);
  return NextResponse.redirect(loginUrl);
}

export default hasClerkKeys
  ? clerkMiddleware(async (auth, req) => {
      const redirect = await adminGuard(req);
      if (redirect) return redirect;
      if (isUserDashboard(req)) {
        await auth.protect();
      }
    })
  : async function middleware(req: NextRequest) {
      const redirect = await adminGuard(req);
      if (redirect) return redirect;
      if (isUserDashboard(req)) {
        const signIn = new URL("/sign-in", req.url);
        signIn.searchParams.set("redirect_url", req.nextUrl.pathname);
        return NextResponse.redirect(signIn);
      }
      return NextResponse.next();
    };

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
