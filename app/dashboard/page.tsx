import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ThemePicker } from "@/components/admin/theme-picker";
import { Brand } from "@/components/site/brand";
import { UserOverview } from "@/components/user/user-overview";

const hasClerkKeys =
  Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) &&
  Boolean(process.env.CLERK_SECRET_KEY);

export default async function UserDashboardPage() {
  if (!hasClerkKeys) {
    return (
      <div className="bg-grid flex min-h-screen flex-col">
        <header className="flex items-center justify-between border-b border-border px-6 py-5">
          <Brand />
          <ThemePicker />
        </header>
        <main className="mx-auto flex w-full max-w-lg flex-1 flex-col justify-center px-6 py-16">
          <p className="text-xs tracking-[0.2em] text-[var(--accent-brand)] uppercase">
            {"// user"}
          </p>
          <h1 className="font-display mt-4 text-4xl">DASHBOARD</h1>
          <p className="mt-3 text-sm text-muted-foreground">
            Add Clerk keys to{" "}
            <code className="font-mono text-xs">.env.local</code> to enable user
            auth.
          </p>
          <Link
            href="/"
            className="mt-6 text-sm text-foreground underline-offset-4 hover:underline"
          >
            Back home
          </Link>
        </main>
      </div>
    );
  }

  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  return <UserOverview />;
}
