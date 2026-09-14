import { UserShell } from "@/components/user/user-shell";

const hasClerkKeys =
  Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) &&
  Boolean(process.env.CLERK_SECRET_KEY);

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  if (!hasClerkKeys) return children;
  return <UserShell>{children}</UserShell>;
}
