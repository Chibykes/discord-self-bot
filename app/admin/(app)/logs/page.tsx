"use client";

import { useState } from "react";
import { ApiError } from "@/lib/api";
import { ClearLogsButton } from "@/components/admin/clear-logs-button";
import { Input } from "@/components/ui/input";
import { useAdminLogs } from "@/services/admin/queries";

const levels = ["all", "info", "warn", "error"] as const;

function levelClass(level: string) {
  if (level === "error") return "text-[#f87171]";
  if (level === "warn") return "text-[var(--accent-brand)]";
  return "text-[var(--success)]";
}

export default function AdminLogsPage() {
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState<(typeof levels)[number]>("all");
  const logsQuery = useAdminLogs(
    {
      q: query.trim() || undefined,
      ...(level === "all" ? {} : { level }),
    },
    { refetchInterval: 10_000 }
  );
  const logs = logsQuery.data?.logs ?? [];

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs tracking-[0.2em] text-[var(--accent-brand)] uppercase">
            {"// stream"}
          </p>
          <h2 className="font-display mt-3 text-4xl leading-none">LOGS</h2>
          <p className="mt-3 max-w-md text-sm text-muted-foreground">
            Filter the wire. Rows come from activity logs.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search message, owner, bot"
            className="sm:w-72"
            aria-label="Search logs"
          />
          <div
            className="flex border border-border"
            role="group"
            aria-label="Filter by level"
          >
            {levels.map((item) => (
              <button
                key={item}
                type="button"
                onClick={() => setLevel(item)}
                aria-pressed={level === item}
                className={`px-3 py-2 text-[10px] tracking-wider uppercase ${
                  level === item
                    ? "bg-[var(--accent-brand)] text-white"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {item}
              </button>
            ))}
          </div>
        </div>
      </div>

      {logsQuery.isError ? (
        <p className="text-sm text-[#f87171]">
          {logsQuery.error instanceof ApiError
            ? logsQuery.error.message
            : "Could not load logs."}
        </p>
      ) : null}

      <div className="border border-border bg-[var(--surface)] font-mono text-xs">
        <div className="flex items-center gap-1.5 border-b border-border px-4 py-3">
          <span className="h-2 w-2 bg-[#f87171]" />
          <span className="h-2 w-2 bg-[var(--accent-brand)]" />
          <span className="h-2 w-2 bg-[var(--success)]" />
          <span className="ml-2 text-muted-foreground">
            bot-console — {logs.length} lines
          </span>
          <div className="ml-auto">
            <ClearLogsButton disabled={logsQuery.isPending} />
          </div>
        </div>
        <ul aria-live="polite" aria-label="Log entries">
          {logs.map((log) => (
            <li
              key={log.id}
              className="grid gap-1 border-b border-border px-4 py-3 last:border-0 sm:grid-cols-[4.5rem_1fr_auto] sm:items-baseline sm:gap-4"
            >
              <span className={levelClass(log.level)}>{log.level}</span>
              <span className="text-foreground">{log.message}</span>
              <span className="text-muted-foreground">
                {new Date(log.createdAt).toLocaleTimeString()}
                {log.botId != null ? ` · #${log.botId}` : ""}
                {log.owner ? ` · ${log.owner}` : ""}
              </span>
            </li>
          ))}
          {logsQuery.isPending ? (
            <li className="px-4 py-10 text-center text-muted-foreground">
              Loading logs.
            </li>
          ) : null}
          {!logsQuery.isPending && logs.length === 0 ? (
            <li className="px-4 py-10 text-center text-muted-foreground">
              No lines match.
            </li>
          ) : null}
        </ul>
        <p className="border-t border-border px-4 py-3 text-muted-foreground">
          <span className="text-[var(--accent-brand)]">$</span>{" "}
          <span className="animate-pulse">▍</span>
        </p>
      </div>
    </div>
  );
}
