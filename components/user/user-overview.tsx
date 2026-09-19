"use client";

import Link from "next/link";
import { ApiError } from "@/lib/api";
import { statusClass } from "@/components/admin/bot-controls";
import { useMe, useMyBots, useMyLogs } from "@/services/me/queries";

export function UserOverview() {
  const me = useMe();
  const botsQuery = useMyBots({ limit: 50 });
  const logsQuery = useMyLogs({ limit: 8 }, { refetchInterval: 10_000 });
  const bots = botsQuery.data?.bots ?? [];
  const logs = logsQuery.data?.logs ?? [];
  const running = bots.filter((bot) => bot.status === "running").length;
  const stopped = bots.filter((bot) => bot.status === "stopped").length;
  const disabled = bots.filter((bot) => bot.status === "disabled").length;
  const expired = bots.filter((bot) => bot.status === "expired").length;
  const account = me.data?.user;

  const stats = [
    {
      label: "On wire",
      value: running,
      hint: `${bots.length} registered`,
    },
    {
      label: "Stopped",
      value: stopped,
      hint: `${disabled} disabled · ${expired} expired`,
    },
    {
      label: "Events",
      value: logs.length,
      hint: `${logs.filter((log) => log.level === "error").length} errors`,
    },
    {
      label: "Account",
      value: account?.disabled ? "Locked" : account ? "Ready" : "—",
      hint: account?.name ?? "Loading",
    },
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-10">
      <div>
        <p className="text-xs tracking-[0.2em] text-[var(--accent-brand)] uppercase">
          {"// overview"}
        </p>
        <h2 className="font-display mt-3 text-4xl leading-none sm:text-5xl">
          YOUR WIRE
        </h2>
        <p className="mt-3 max-w-md text-sm text-muted-foreground">
          Clients you own. Pause and stop stay here. Disable stays with the operator.
        </p>
      </div>

      {botsQuery.isError || logsQuery.isError ? (
        <p className="text-sm text-[#f87171]">
          {botsQuery.error instanceof ApiError
            ? botsQuery.error.message
            : logsQuery.error instanceof ApiError
              ? logsQuery.error.message
              : "Could not load overview."}
        </p>
      ) : null}

      <dl className="grid border border-border bg-[var(--surface)] sm:grid-cols-2 xl:grid-cols-4 [&>div]:border-border [&>div]:sm:border-r [&>div]:xl:border-b-0">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="border-b px-5 py-5 last:border-b-0 sm:[&:nth-child(2n)]:border-r-0 xl:border-r xl:[&:nth-child(2n)]:border-r xl:last:border-r-0"
          >
            <dt className="text-xs tracking-wider text-muted-foreground uppercase">
              {stat.label}
            </dt>
            <dd className="font-display mt-2 text-4xl tabular-nums">
              {botsQuery.isPending && typeof stat.value === "number" ? "—" : stat.value}
            </dd>
            <p className="mt-1 text-xs text-muted-foreground">{stat.hint}</p>
          </div>
        ))}
      </dl>

      <section>
        <div className="mb-4 flex items-baseline justify-between border-b border-border pb-4">
          <h3 className="font-display text-2xl">BOTS</h3>
          <Link
            href="/dashboard/bots"
            className="text-xs tracking-wider text-muted-foreground uppercase hover:text-[var(--accent-brand)]"
          >
            Manage
          </Link>
        </div>
        <div className="border border-border bg-[var(--surface)]">
          {bots.slice(0, 5).map((bot) => (
            <Link
              key={bot.id}
              href={`/dashboard/bots/${bot.id}`}
              className="grid grid-cols-[4rem_1fr_7rem] items-center gap-4 border-b border-border px-5 py-4 last:border-0 hover:bg-muted/40"
            >
              <span className="font-mono text-sm text-[var(--accent-brand)]">#{bot.id}</span>
              <span>{bot.discordDisplayName || bot.discordUsername || "Not connected"}</span>
              <span className={`text-right text-xs tracking-wider uppercase ${statusClass(bot.status)}`}>
                {bot.status}
              </span>
            </Link>
          ))}
          {botsQuery.isPending ? (
            <p className="px-5 py-10 text-center text-sm text-muted-foreground">Loading bots.</p>
          ) : null}
          {!botsQuery.isPending && bots.length === 0 ? (
            <p className="px-5 py-10 text-center text-sm text-muted-foreground">
              No bots yet. Create one from Bots.
            </p>
          ) : null}
        </div>
      </section>

      <section>
        <div className="mb-4 flex items-baseline justify-between border-b border-border pb-4">
          <h3 className="font-display text-2xl">LATEST WIRE</h3>
          <Link
            href="/dashboard/logs"
            className="text-xs tracking-wider text-muted-foreground uppercase hover:text-[var(--accent-brand)]"
          >
            All logs
          </Link>
        </div>
        <div className="border border-border bg-[var(--surface)] font-mono text-xs">
          <ul>
            {logs.map((log) => (
              <li
                key={log.id}
                className="flex flex-col gap-1 border-b border-border px-4 py-3 last:border-0 sm:flex-row sm:items-center sm:gap-4"
              >
                <span
                  className={
                    log.level === "error"
                      ? "text-[#f87171]"
                      : log.level === "warn"
                        ? "text-[var(--accent-brand)]"
                        : "text-[var(--success)]"
                  }
                >
                  {log.level}
                </span>
                <span className="text-foreground">{log.message}</span>
                <span className="text-muted-foreground sm:ml-auto">
                  {new Date(log.createdAt).toLocaleTimeString()}
                  {log.botId != null ? ` · #${log.botId}` : ""}
                </span>
              </li>
            ))}
            {!logsQuery.isPending && logs.length === 0 ? (
              <li className="px-4 py-10 text-center text-muted-foreground">No activity yet.</li>
            ) : null}
          </ul>
        </div>
      </section>
    </div>
  );
}
