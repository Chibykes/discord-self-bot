"use client";

import { useMemo, useState } from "react";
import { initialUsers } from "@/lib/mocks/users";
import { initialBots } from "@/lib/mocks/bots";
import { initialLogs } from "@/lib/mocks/logs";

export default function AdminOverviewPage() {
  const [users] = useState(initialUsers);
  const [bots] = useState(initialBots);
  const [logs] = useState(initialLogs);

  const stats = useMemo(
    () => [
      {
        label: "Users",
        value: users.length,
        hint: `${users.filter((u) => u.disabled).length} disabled`,
      },
      {
        label: "On wire",
        value: bots.filter((b) => b.status === "running").length,
        hint: `${bots.length} registered`,
      },
      {
        label: "Stopped",
        value: bots.filter((b) => b.status === "stopped").length,
        hint: "Ready to start",
      },
      {
        label: "Events",
        value: logs.length,
        hint: `${logs.filter((l) => l.level === "error").length} errors`,
      },
    ],
    [users, bots, logs]
  );

  return (
    <div className="mx-auto max-w-6xl space-y-10">
      <div>
        <p className="text-xs tracking-[0.2em] text-[var(--accent-brand)] uppercase">
          // overview
        </p>
        <h2 className="font-display mt-3 text-4xl leading-none sm:text-5xl">
          SYSTEM STATUS
        </h2>
        <p className="mt-3 max-w-md text-sm text-muted-foreground">
          Snapshot of accounts and clients currently on the system. Mock data
          until the API lands.
        </p>
      </div>

      <dl className="grid border border-border bg-[var(--surface)] sm:grid-cols-2 xl:grid-cols-4 [&>div]:border-border [&>div]:sm:border-r [&>div]:xl:border-b-0">
        {stats.map((stat) => (
          <div
            key={stat.label}
            className="border-b px-5 py-5 last:border-b-0 sm:[&:nth-child(2n)]:border-r-0 xl:border-r xl:[&:nth-child(2n)]:border-r xl:last:border-r-0"
          >
            <dt className="text-xs tracking-wider text-muted-foreground uppercase">
              {stat.label}
            </dt>
            <dd className="font-display mt-2 text-4xl tabular-nums">{stat.value}</dd>
            <p className="mt-1 text-xs text-muted-foreground">{stat.hint}</p>
          </div>
        ))}
      </dl>

      <section>
        <div className="mb-4 flex items-baseline justify-between border-b border-border pb-4">
          <h3 className="font-display text-2xl">LATEST WIRE</h3>
          <span className="text-xs tracking-wider text-muted-foreground uppercase">
            Activity
          </span>
        </div>
        <div className="border border-border bg-[var(--surface)] font-mono text-xs">
          <div className="flex items-center gap-1.5 border-b border-border px-4 py-3">
            <span className="h-2 w-2 bg-[#f87171]" />
            <span className="h-2 w-2 bg-[var(--accent-brand)]" />
            <span className="h-2 w-2 bg-[var(--success)]" />
            <span className="ml-2 text-muted-foreground">console — logs</span>
          </div>
          <ul>
            {logs.slice(0, 5).map((log) => (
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
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
