import { UserButton } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ThemePicker } from "@/components/admin/theme-picker";
import { Brand } from "@/components/site/brand";

const hasClerkKeys =
  Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) &&
  Boolean(process.env.CLERK_SECRET_KEY);

export default async function UserDashboardPage() {
  if (!hasClerkKeys) {
    return (
      <div className="mx-auto flex min-h-screen max-w-lg flex-col justify-center gap-4 px-6">
        <p className="text-xs tracking-[0.2em] text-[var(--accent-brand)] uppercase">
          // user
        </p>
        <h1 className="font-display text-4xl">DASHBOARD</h1>
        <p className="text-muted-foreground">
          Add Clerk keys to <code className="font-mono text-sm">.env.local</code>{" "}
          to enable user auth.
        </p>
        <Link href="/" className="text-sm underline-offset-4 hover:underline">
          Back home
        </Link>
      </div>
    );
  }

  const { userId } = await auth();
  if (!userId) redirect("/sign-in");

  return (
    <div className="min-h-screen bg-background">
      <header className="flex items-center justify-between border-b border-border px-6 py-5">
        <Brand href="/dashboard" />
        <div className="flex items-center gap-3">
          <ThemePicker />
          <UserButton />
        </div>
      </header>
      <main className="mx-auto max-w-3xl px-6 py-16">
        <p className="text-xs tracking-[0.2em] text-[var(--accent-brand)] uppercase">
          // your account
        </p>
        <h1 className="font-display mt-4 text-4xl">DASHBOARD</h1>
        <p className="mt-3 max-w-md text-muted-foreground">
          Your bots show up here next. Operators use the{" "}
          <Link href="/admin" className="text-foreground underline-offset-4 hover:underline">
            admin console
          </Link>
          .
        </p>
        <p className="mt-8 border border-border bg-[var(--surface)] px-5 py-4 font-mono text-xs text-muted-foreground">
          <span className="text-[var(--accent-brand)]">$</span> whoami → {userId}
        </p>
      </main>
    </div>
  );
}
