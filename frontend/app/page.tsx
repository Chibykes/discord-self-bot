import Link from "next/link";
import { Brand } from "@/components/site/brand";
import { UserAuthControls } from "@/components/site/user-auth";
import { ThemePicker } from "@/components/admin/theme-picker";

const hasClerkKeys =
  Boolean(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY) &&
  Boolean(process.env.CLERK_SECRET_KEY);

const features = [
  {
    title: "User control",
    body: "See every account, disable a person, and take their bots offline in one action.",
  },
  {
    title: "Bot registry",
    body: "Create a bot, attach an owner, then start, stop, or disable it without touching secrets files.",
  },
  {
    title: "Live activity",
    body: "Read connect failures, rate limits, and admin actions as a single filtered log.",
  },
  {
    title: "Split auth",
    body: "Users sign in with Clerk. Admins use a separate password — no shared role surface.",
  },
];

const pipeline = [
  { cmd: "list users --status active", out: "4 accounts · 1 disabled" },
  { cmd: "list bots --running", out: "2 clients holding a socket" },
  { cmd: "create bot --owner usr_01", out: "bot #5 written, stopped" },
  { cmd: "tail logs --level error", out: "1 login failure on bot #4" },
];

export default function HomePage() {
  return (
    <div className="flex min-h-screen flex-1 flex-col">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <Brand />
          <nav className="hidden items-center gap-8 text-xs tracking-wider text-muted-foreground uppercase sm:flex">
            <a href="#features" className="hover:text-foreground">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-foreground">
              How it works
            </a>
          </nav>
          <div className="flex items-center gap-4">
            <ThemePicker />
            {hasClerkKeys ? (
              <UserAuthControls />
            ) : (
              <>
                <Link
                  href="/sign-in"
                  className="text-xs tracking-wider text-muted-foreground uppercase transition-colors hover:text-foreground"
                >
                  Log in
                </Link>
                <Link
                  href="/sign-up"
                  className="text-xs tracking-wider text-muted-foreground uppercase transition-colors hover:text-foreground"
                >
                  Sign up
                </Link>
              </>
            )}
            <Link
              href="/admin/login"
              className="border border-foreground bg-foreground px-4 py-2 text-xs tracking-wider text-background uppercase transition-colors hover:bg-transparent hover:text-foreground"
            >
              Admin
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="bg-grid border-b border-border">
          <div className="mx-auto grid max-w-6xl gap-12 px-6 py-20 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:py-28">
            <div>
              <p className="text-xs tracking-[0.2em] text-[var(--accent-brand)] uppercase">
                // bot operations toolkit
              </p>
              <h1 className="font-display mt-5 text-5xl leading-[0.98] text-foreground sm:text-6xl lg:text-7xl">
                KEEP EVERY
                <br />
                BOT ON THE
                <br />
                WIRE.
              </h1>
              <p className="mt-6 max-w-md text-base text-muted-foreground">
                One admin console for accounts, live Discord clients, and the
                log of everything they do — no secrets file edits.
              </p>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                <Link
                  href="/admin/login"
                  className="bg-[var(--accent-brand)] px-6 py-3 text-center text-sm font-medium text-white transition-colors hover:bg-[var(--accent-hover)]"
                >
                  Open console
                </Link>
                <a
                  href="#how-it-works"
                  className="border border-border px-6 py-3 text-center text-sm font-medium text-foreground transition-colors hover:border-[var(--accent-brand)]"
                >
                  See how it works
                </a>
              </div>
              <dl className="mt-10 grid grid-cols-3 gap-6 border-t border-border pt-6 text-xs tracking-wider text-muted-foreground uppercase">
                <div>
                  <dt>Users</dt>
                  <dd className="mt-1 text-foreground">Clerk</dd>
                </div>
                <div>
                  <dt>Admin</dt>
                  <dd className="mt-1 text-foreground">Password</dd>
                </div>
                <div>
                  <dt>Bots</dt>
                  <dd className="mt-1 text-foreground">Always on</dd>
                </div>
              </dl>
            </div>

            <div className="border border-border bg-[var(--surface)]">
              <div className="flex items-center gap-1.5 border-b border-border px-4 py-3">
                <span className="h-2 w-2 bg-[#f87171]" />
                <span className="h-2 w-2 bg-[var(--accent-brand)]" />
                <span className="h-2 w-2 bg-[var(--success)]" />
                <span className="ml-2 text-xs text-muted-foreground">
                  bot-console — pipeline
                </span>
              </div>
              <div className="space-y-3 p-5 font-mono text-xs leading-relaxed">
                {pipeline.map((line) => (
                  <div key={line.cmd}>
                    <p className="text-foreground">
                      <span className="text-[var(--accent-brand)]">$</span> {line.cmd}
                    </p>
                    <p className="text-[var(--success)]">→ {line.out}</p>
                  </div>
                ))}
                <p className="text-muted-foreground">
                  <span className="text-[var(--accent-brand)]">$</span>{" "}
                  <span className="animate-pulse">▍</span>
                </p>
              </div>
            </div>
          </div>
        </section>

        <section id="features" className="border-b border-border">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <div className="flex items-baseline justify-between border-b border-border pb-6">
              <h2 className="font-display text-3xl text-foreground sm:text-4xl">
                FOUR TOOLS
              </h2>
              <span className="hidden text-xs tracking-wider text-muted-foreground uppercase sm:block">
                One console
              </span>
            </div>
            {features.map((feature, index) => (
              <div
                key={feature.title}
                className="grid grid-cols-[3rem_1fr] gap-6 border-b border-border py-7 sm:grid-cols-[4rem_1fr_1fr]"
              >
                <span className="font-mono text-sm text-[var(--accent-brand)]">
                  0{index + 1}
                </span>
                <h3 className="font-medium text-foreground">{feature.title}</h3>
                <p className="col-span-2 text-sm leading-relaxed text-muted-foreground sm:col-span-1">
                  {feature.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section id="how-it-works" className="border-b border-border">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <h2 className="font-display text-3xl text-foreground sm:text-4xl">
              RUN THE PIPELINE
            </h2>
            <p className="mt-3 max-w-md text-muted-foreground">
              From a signed-in admin to a bot that stays connected — four
              commands, one surface.
            </p>
            <div className="mt-10 border border-border bg-[var(--surface)] text-sm">
              {pipeline.map((line, index) => (
                <div
                  key={line.cmd}
                  className={`flex flex-col gap-1 px-5 py-4 sm:flex-row sm:items-center sm:gap-4 ${
                    index < pipeline.length - 1 ? "border-b border-border" : ""
                  }`}
                >
                  <span className="font-mono text-xs text-[var(--accent-brand)]">
                    0{index + 1}
                  </span>
                  <span className="text-foreground">
                    <span className="text-[var(--accent-brand)]">$</span> {line.cmd}
                  </span>
                  <span className="text-muted-foreground sm:ml-auto">
                    → {line.out}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="border-b border-border bg-foreground">
          <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-6 py-16 sm:flex-row sm:items-center sm:justify-between">
            <h2 className="font-display text-3xl text-background sm:text-4xl">
              READY TO TAKE
              <br />
              THE WIRE?
            </h2>
            <Link
              href="/admin/login"
              className="border border-background bg-background px-6 py-3 text-sm font-medium text-foreground transition-colors hover:bg-transparent hover:text-background"
            >
              Open console
            </Link>
          </div>
        </section>
      </main>

      <footer>
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-4 px-6 py-8 text-xs text-muted-foreground sm:flex-row">
          <Brand />
          <p>Built for operators who keep bots online.</p>
        </div>
      </footer>
    </div>
  );
}
