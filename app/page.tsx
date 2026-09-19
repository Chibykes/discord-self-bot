import Link from "next/link";
import { Brand } from "@/components/site/brand";
import { UserAuthControls } from "@/components/site/user-auth";
import { ThemePicker } from "@/components/admin/theme-picker";
import { isClerkEnabled } from "@/lib/clerk";

export const dynamic = "force-dynamic";

const features = [
  {
    title: "Instant join alerts",
    body: "When someone joins a Discord server you watch, you get notified right away — no refreshing, no missed welcomes.",
  },
  {
    title: "Discord or Telegram",
    body: "Send alerts into a Discord channel, to Telegram, or both. Pick what fits how you already work.",
  },
  {
    title: "Pay with credits",
    body: "Top up a wallet, then spend credits to run or renew a watcher for a set period. Pause or stop anytime from the dashboard.",
  },
  {
    title: "Always-on dashboard",
    body: "Create watchers, start and stop them, renew before they expire, and read a live activity log when something fails or fires.",
  },
];

const forWhom = [
  {
    title: "Server owners & mods",
    body: "Know the moment a new member arrives so you can welcome them, assign roles, or catch spam early.",
  },
  {
    title: "Community operators",
    body: "Run multiple watchers from one account — one dashboard for every server you care about.",
  },
  {
    title: "Solo operators",
    body: "No custom scripts or VPS babysitting. Sign in, fund credits, add a watcher, and leave it running.",
  },
];

const steps = [
  {
    title: "Create an account",
    body: "Sign up and open your dashboard. Your bots, wallet, and activity logs all live in one place.",
  },
  {
    title: "Add credits",
    body: "Deposit into your wallet. Credits pay for bot run time — price and period are shown before you confirm.",
  },
  {
    title: "Set up a watcher",
    body: "Connect a Discord account, choose the server to watch, and pick where alerts should go (channel and/or Telegram).",
  },
  {
    title: "Go live",
    body: "Start the bot. It stays connected, resumes after outages when it can, and pings you on every new join.",
  },
];

const alertDemo = [
  { label: "Server", value: "Acme Community" },
  { label: "Event", value: "New member joined" },
  { label: "User", value: "nova#1842" },
  { label: "Sent to", value: "Telegram · #system" },
];

export default function HomePage() {
  const hasClerkKeys = isClerkEnabled();
  const primaryHref = hasClerkKeys ? "/dashboard" : "/sign-up";
  const primaryLabel = hasClerkKeys ? "Open dashboard" : "Get started";

  return (
    <div className="flex min-h-screen flex-1 flex-col">
      <header className="border-b border-border">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-6 py-5">
          <Brand />
          <nav className="hidden items-center gap-8 text-xs tracking-wider text-muted-foreground uppercase sm:flex">
            <a href="#what-it-is" className="hover:text-foreground">
              What it is
            </a>
            <a href="#features" className="hover:text-foreground">
              Features
            </a>
            <a href="#how-it-works" className="hover:text-foreground">
              How it works
            </a>
            <a href="#credits" className="hover:text-foreground">
              Credits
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
                  className="border border-foreground bg-foreground px-4 py-2 text-xs tracking-wider text-background uppercase transition-colors hover:bg-transparent hover:text-foreground"
                >
                  Sign up
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1">
        <section className="bg-grid border-b border-border">
          <div className="mx-auto grid max-w-6xl gap-12 px-6 py-20 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:py-28">
            <div>
              <p className="text-xs tracking-[0.2em] text-[var(--accent-brand)] uppercase">
                Bot Console
              </p>
              <h1 className="font-display mt-5 text-5xl leading-[0.98] text-foreground sm:text-6xl lg:text-7xl">
                GET ALERTED
                <br />
                WHEN PEOPLE
                <br />
                JOIN DISCORD.
              </h1>
              <p className="mt-6 max-w-lg text-base text-muted-foreground">
                Bot Console is a hosted dashboard for Discord join watchers. A
                new member joins your server — you get a message on Discord or
                Telegram. Manage everything from the web; pay with credits.
              </p>
              <div className="mt-9 flex flex-col gap-3 sm:flex-row">
                <Link
                  href={primaryHref}
                  className="bg-[var(--accent-brand)] px-6 py-3 text-center text-sm font-medium text-white transition-colors hover:bg-[var(--accent-hover)]"
                >
                  {primaryLabel}
                </Link>
                <a
                  href="#what-it-is"
                  className="border border-border px-6 py-3 text-center text-sm font-medium text-foreground transition-colors hover:border-[var(--accent-brand)]"
                >
                  What is this?
                </a>
              </div>
              <dl className="mt-10 grid grid-cols-3 gap-6 border-t border-border pt-6 text-xs tracking-wider text-muted-foreground uppercase">
                <div>
                  <dt>Watches</dt>
                  <dd className="mt-1 text-foreground">Member joins</dd>
                </div>
                <div>
                  <dt>Notifies</dt>
                  <dd className="mt-1 text-foreground">Discord · Telegram</dd>
                </div>
                <div>
                  <dt>Billing</dt>
                  <dd className="mt-1 text-foreground">Credits wallet</dd>
                </div>
              </dl>
            </div>

            <div className="border border-border bg-[var(--surface)]">
              <div className="flex items-center gap-1.5 border-b border-border px-4 py-3">
                <span className="h-2 w-2 bg-[#f87171]" />
                <span className="h-2 w-2 bg-[var(--accent-brand)]" />
                <span className="h-2 w-2 bg-[var(--success)]" />
                <span className="ml-2 text-xs text-muted-foreground">
                  Live alert preview
                </span>
              </div>
              <div className="space-y-4 p-5">
                <p className="text-xs tracking-wider text-[var(--accent-brand)] uppercase">
                  New join detected
                </p>
                <dl className="space-y-3 font-mono text-xs">
                  {alertDemo.map((row) => (
                    <div
                      key={row.label}
                      className="flex items-baseline justify-between gap-4 border-b border-border pb-3 last:border-0 last:pb-0"
                    >
                      <dt className="text-muted-foreground">{row.label}</dt>
                      <dd className="text-right text-foreground">{row.value}</dd>
                    </div>
                  ))}
                </dl>
                <p className="border-t border-border pt-4 text-sm text-[var(--success)]">
                  Alert delivered — you don&apos;t miss the join.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section id="what-it-is" className="border-b border-border">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <p className="text-xs tracking-[0.2em] text-[var(--accent-brand)] uppercase">
              What it is
            </p>
            <h2 className="font-display mt-4 max-w-3xl text-3xl text-foreground sm:text-4xl">
              A web console that watches Discord for new members and tells you
              when they arrive.
            </h2>
            <p className="mt-5 max-w-2xl text-base leading-relaxed text-muted-foreground">
              You connect an account, point it at a server, and choose where
              alerts should land. Bot Console keeps the connection online,
              logs activity, and lets you renew run time with credits — so
              you are not writing or hosting a join bot yourself.
            </p>
            <div className="mt-12 grid gap-8 border-t border-border pt-10 sm:grid-cols-3">
              {forWhom.map((item) => (
                <div key={item.title}>
                  <h3 className="font-medium text-foreground">{item.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {item.body}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="features" className="border-b border-border">
          <div className="mx-auto max-w-6xl px-6 py-20">
            <div className="flex items-baseline justify-between border-b border-border pb-6">
              <h2 className="font-display text-3xl text-foreground sm:text-4xl">
                WHAT YOU GET
              </h2>
              <span className="hidden text-xs tracking-wider text-muted-foreground uppercase sm:block">
                Built for operators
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
              HOW IT WORKS
            </h2>
            <p className="mt-3 max-w-lg text-muted-foreground">
              Four steps from a first visit to a live join alert — no code
              required.
            </p>
            <ol className="mt-10 border border-border bg-[var(--surface)]">
              {steps.map((step, index) => (
                <li
                  key={step.title}
                  className={`grid gap-3 px-5 py-6 sm:grid-cols-[4rem_12rem_1fr] sm:items-start sm:gap-6 ${
                    index < steps.length - 1 ? "border-b border-border" : ""
                  }`}
                >
                  <span className="font-mono text-xs text-[var(--accent-brand)]">
                    0{index + 1}
                  </span>
                  <h3 className="font-medium text-foreground">{step.title}</h3>
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    {step.body}
                  </p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="credits" className="border-b border-border">
          <div className="mx-auto grid max-w-6xl gap-10 px-6 py-20 lg:grid-cols-2 lg:items-start">
            <div>
              <h2 className="font-display text-3xl text-foreground sm:text-4xl">
                CREDITS, NOT SUBSCRIPTIONS GUESSWORK
              </h2>
              <p className="mt-4 max-w-md text-muted-foreground">
                You fund a wallet, then spend credits to start or renew a
                watcher for a fixed period. See the cost before you confirm.
                Stop a bot and it stops using your balance for new time.
              </p>
            </div>
            <ul className="border border-border bg-[var(--surface)] text-sm">
              <li className="border-b border-border px-5 py-4 text-muted-foreground">
                <span className="block font-medium text-foreground">
                  Deposit
                </span>
                Add funds to your wallet from the dashboard.
              </li>
              <li className="border-b border-border px-5 py-4 text-muted-foreground">
                <span className="block font-medium text-foreground">
                  Run or renew
                </span>
                Spend credits for a period of watch time on each bot.
              </li>
              <li className="px-5 py-4 text-muted-foreground">
                <span className="block font-medium text-foreground">
                  Stay in control
                </span>
                Start, stop, or renew from the same bots page — activity logs
                show what happened.
              </li>
            </ul>
          </div>
        </section>

        <section id="notice" className="border-b border-border">
          <div className="mx-auto max-w-6xl px-6 py-16">
            <h2 className="font-display text-2xl text-foreground sm:text-3xl">
              BEFORE YOU START
            </h2>
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground">
              This product uses Discord user accounts (self-bots) to watch for
              joins. That violates Discord&apos;s Terms of Service. Accounts can
              be limited or banned. Use at your own risk, only on servers and
              accounts you are allowed to operate, and never for spam or abuse.
            </p>
          </div>
        </section>

        <section className="border-b border-border bg-[var(--accent-brand)]">
          <div className="mx-auto flex max-w-6xl flex-col items-start gap-6 px-6 py-16 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-display text-3xl text-black sm:text-4xl">
                READY TO CATCH
                <br />
                THE NEXT JOIN?
              </h2>
              <p className="mt-3 max-w-sm text-sm text-black/70">
                Sign up, add credits, connect a watcher, and get alerts on
                Discord or Telegram.
              </p>
            </div>
            <Link
              href={primaryHref}
              className="border border-black bg-black px-6 py-3 text-sm font-medium text-[var(--accent-brand)] transition-colors hover:bg-transparent hover:text-black"
            >
              {primaryLabel}
            </Link>
          </div>
        </section>
      </main>

      <footer>
        <div className="mx-auto flex max-w-6xl flex-col gap-4 px-6 py-8 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <Brand />
          <p className="max-w-md sm:text-right">
            Public join-alert console for Discord · Discord or Telegram ·
            credits wallet.{" "}
            <a href="#notice" className="underline hover:text-foreground">
              Read the notice
            </a>
            .
          </p>
        </div>
      </footer>
    </div>
  );
}
