"use client";

import { ApiError } from "@/lib/api";
import { useMe, useMyBots } from "@/services/me/queries";

export default function AccountPage() {
  const me = useMe();
  const botsQuery = useMyBots();
  const user = me.data?.user;
  const bots = botsQuery.data?.bots ?? [];

  const rows = [
    { label: "Name", value: user?.name ?? "—" },
    { label: "Email", value: user?.email ?? "—" },
    { label: "Status", value: user?.disabled ? "Disabled" : user ? "Active" : "—" },
    { label: "Bots", value: String(user?.botCount ?? bots.length) },
    { label: "Local id", value: user?.id ?? "—" },
  ];

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <p className="text-xs tracking-[0.2em] text-[var(--accent-brand)] uppercase">
          {"// account"}
        </p>
        <h2 className="font-display mt-3 text-4xl leading-none">PROFILE</h2>
        <p className="mt-3 max-w-md text-sm text-muted-foreground">
          This is the local account your bots attach to. Clerk owns the sign-in.
        </p>
      </div>

      {me.isError ? (
        <p className="text-sm text-[#f87171]">
          {me.error instanceof ApiError ? me.error.message : "Could not load account."}
        </p>
      ) : null}

      {user?.disabled ? (
        <p className="border border-[#f87171] px-4 py-3 text-sm text-[#f87171]">
          Account disabled. Existing bots are off the wire. Create, edit, pause, and
          stop are blocked until an operator enables you.
        </p>
      ) : null}

      <dl className="border border-border bg-[var(--surface)]">
        {rows.map((row) => (
          <div
            key={row.label}
            className="grid gap-1 border-b border-border px-5 py-4 last:border-0 sm:grid-cols-[8rem_1fr] sm:items-baseline"
          >
            <dt className="text-[10px] tracking-wider text-muted-foreground uppercase">
              {row.label}
            </dt>
            <dd className="font-mono text-sm">{me.isPending ? "—" : row.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
