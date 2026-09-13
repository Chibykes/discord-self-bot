import { UserButton } from "@clerk/nextjs";
import { auth, currentUser } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ThemePicker } from "@/components/admin/theme-picker";
import { Brand } from "@/components/site/brand";
import { ClerkUser } from "@/server/middleware/clerk-user";
import { AdminUtils } from "@/server/utils/admin";

const hasClerkKeys =
  Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) &&
  Boolean(process.env.CLERK_SECRET_KEY);

type LocalUser = {
  id: string;
  name: string;
  email: string;
  clerkId: string | null;
  disabled: boolean;
  botCount: number;
};

async function syncLocalUser(): Promise<LocalUser | null> {
  try {
    const user = await ClerkUser.current();
    return user ? AdminUtils.serializeUser(user) : null;
  } catch {
    return null;
  }
}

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

  const user = await currentUser();
  const localUser = await syncLocalUser();
  const name = localUser?.name || user?.firstName || user?.username || "there";
  const email = localUser?.email || user?.primaryEmailAddress?.emailAddress;
  const botCount = localUser?.botCount ?? 0;
  const stats = [
    {
      label: "Bots",
      value: String(botCount),
      hint: botCount === 0 ? "None registered" : "Owned by this account",
    },
    { label: "On wire", value: "0", hint: "Nothing connected" },
    {
      label: "Status",
      value: localUser?.disabled
        ? "Disabled"
        : localUser
        ? "Ready"
        : "Unsynced",
      hint: localUser
        ? "Local account linked"
        : "Local user row was not written",
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="flex items-center justify-between border-b border-border px-6 py-5">
        <Brand href="/dashboard" />
        <div className="flex items-center gap-3">
          <ThemePicker />
          <UserButton />
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-6 py-12">
        <p className="text-xs tracking-[0.2em] text-[var(--accent-brand)] uppercase">
          {"// your account"}
        </p>
        <h1 className="font-display mt-3 text-4xl leading-none sm:text-5xl">
          DASHBOARD
        </h1>
        <p className="mt-3 max-w-md text-sm text-muted-foreground">
          Signed in as {name}
          {email ? ` · ${email}` : ""}. Your bots show up here next. Operators
          use the{" "}
          <Link
            href="/admin"
            className="text-foreground underline-offset-4 hover:underline"
          >
            admin console
          </Link>
          .
        </p>

        <dl className="mt-10 grid border border-border bg-[var(--surface)] sm:grid-cols-3 [&>div]:border-border">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="border-b px-5 py-5 last:border-b-0 sm:border-r sm:border-b-0 sm:last:border-r-0"
            >
              <dt className="text-xs tracking-wider text-muted-foreground uppercase">
                {stat.label}
              </dt>
              <dd className="font-display mt-2 text-4xl tabular-nums">
                {stat.value}
              </dd>
              <p className="mt-1 text-xs text-muted-foreground">{stat.hint}</p>
            </div>
          ))}
        </dl>

        <section className="mt-10">
          <div className="mb-4 flex items-baseline justify-between border-b border-border pb-4">
            <h2 className="font-display text-2xl">YOUR BOTS</h2>
            <span className="text-xs tracking-wider text-muted-foreground uppercase">
              {botCount === 0 ? "Empty" : "Linked"}
            </span>
          </div>
          <div className="border border-border bg-[var(--surface)]">
            <div className="flex items-center gap-1.5 border-b border-border px-4 py-3">
              <span className="h-2 w-2 bg-[#f87171]" />
              <span className="h-2 w-2 bg-[var(--accent-brand)]" />
              <span className="h-2 w-2 bg-[var(--success)]" />
              <span className="ml-2 text-xs text-muted-foreground">
                bot-console — yours
              </span>
            </div>
            <div className="space-y-2 p-5 font-mono text-xs leading-relaxed">
              <p className="text-foreground">
                <span className="text-[var(--accent-brand)]">$</span> list bots
                --mine
              </p>
              <p className="text-[var(--success)]">→ {botCount} clients</p>
              <p className="text-muted-foreground">
                {localUser
                  ? `Local id ${localUser.id}. Bots attach to that row, not the Clerk id.`
                  : "Sign-in worked, but no local user row exists yet. Check Clerk keys and DATABASE_URL."}
              </p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}
