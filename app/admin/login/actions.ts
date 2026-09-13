"use server";

import { redirect } from "next/navigation";
import {
  clearAdminSessionCookie,
  createAdminSessionToken,
  getAdminPassword,
  setAdminSessionCookie,
} from "@/lib/admin-auth";

export type AdminLoginState = {
  error?: string;
};

export async function loginAdmin(
  _prev: AdminLoginState,
  formData: FormData
): Promise<AdminLoginState> {
  const password = String(formData.get("password") ?? "");
  const expected = getAdminPassword();

  if (!expected) {
    return { error: "ADMIN_LOGIN_PASSWORD is not configured." };
  }

  if (password !== expected) {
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
