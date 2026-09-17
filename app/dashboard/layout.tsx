import { UserShell } from "@/components/user/user-shell";
import { isClerkEnabled } from "@/lib/clerk";
import { connection } from "next/server";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  await connection();
  if (!isClerkEnabled()) return children;
  return <UserShell>{children}</UserShell>;
}
