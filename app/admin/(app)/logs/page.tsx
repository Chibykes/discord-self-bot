"use client";

import { useMemo, useState } from "react";
import { initialLogs, type MockLog } from "@/lib/mocks/logs";
import { Input } from "@/components/ui/input";

const levels = ["all", "info", "warn", "error"] as const;

function levelClass(level: MockLog["level"]) {
  if (level === "error") return "text-[#f87171]";
  if (level === "warn") return "text-[var(--accent-brand)]";
  return "text-[var(--success)]";
}

export default function AdminLogsPage() {
  const [logs] = useState<MockLog[]>(initialLogs);
  const [query, setQuery] = useState("");
  const [level, setLevel] = useState<(typeof levels)[number]>("all");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((log) => {
      const levelOk = level === "all" || log.level === level;
      const queryOk =
        !q ||
        log.message.toLowerCase().includes(q) ||
        (log.owner?.toLowerCase().includes(q) ?? false) ||
        (log.botId != null && String(log.botId).includes(q));
      return levelOk && queryOk;
    });
  }, [logs, query, level]);

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs tracking-[0.2em] text-[var(--accent-brand)] uppercase">
            // stream
          </p>
          <h2 className="font-display mt-3 text-4xl leading-none">LOGS</h2>
          <p className="mt-3 max-w-md text-sm text-muted-foreground">
            Filter the wire. Live tail lands when workers report back.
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
          <div className="flex border border-border" role="group" aria-label="Filter by level">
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

      <div className="border border-border bg-[var(--surface)] font-mono text-xs">
        <div className="flex items-center gap-1.5 border-b border-border px-4 py-3">
          <span className="h-2 w-2 bg-[#f87171]" />
          <span className="h-2 w-2 bg-[var(--accent-brand)]" />
          <span className="h-2 w-2 bg-[var(--success)]" />
          <span className="ml-2 text-muted-foreground">
            bot-console — {filtered.length} lines
          </span>
        </div>
        <ul aria-live="polite" aria-label="Log entries">
          {filtered.map((log) => (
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
          {filtered.length === 0 ? (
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
