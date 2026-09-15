"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import {
  clearAdminSessionCookie,
  createAdminSessionToken,
  getAdminPassword,
  setAdminSessionCookie,
} from "@/lib/admin-auth";
import { RateLimit } from "@/server/utils/rate-limit";
import { timingSafeEqual } from "node:crypto";

export type AdminLoginState = {
  error?: string;
};

function passwordsMatch(left: string, right: string) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

export async function loginAdmin(
  _prev: AdminLoginState,
  formData: FormData
): Promise<AdminLoginState> {
  const headerStore = await headers();
  const ip =
    headerStore.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    headerStore.get("x-real-ip")?.trim() ||
    "unknown";
  if (!RateLimit.allow(`admin-login:${ip}`, 5, 60_000)) {
    return { error: "Too many attempts. Try again later." };
  }

  const password = String(formData.get("password") ?? "");
  const expected = getAdminPassword();

  if (!expected) {
    return { error: "ADMIN_LOGIN_PASSWORD is not configured." };
  }

  if (!passwordsMatch(password, expected)) {
    return { error: "Invalid password." };
  }

  const token = await createAdminSessionToken();
  await setAdminSessionCookie(token);
  redirect("/admin");
}

export async function logoutAdmin() {
  await clearAdminSessionCookie();
  redirect("/admin/login");
}
