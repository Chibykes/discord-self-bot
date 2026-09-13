"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { initialUsers, type MockUser } from "@/lib/mocks/users";
import { Input } from "@/components/ui/input";

export default function AdminUsersPage() {
  const [users, setUsers] = useState<MockUser[]>(initialUsers);
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
    );
  }, [users, query]);

  function toggleDisabled(id: string) {
    setUsers((prev) =>
      prev.map((user) => {
        if (user.id !== id) return user;
        const disabled = !user.disabled;
        toast.success(
          disabled
            ? `${user.name} disabled — bots would stop`
            : `${user.name} enabled`
        );
        return { ...user, disabled };
      })
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs tracking-[0.2em] text-[var(--accent-brand)] uppercase">
            // directory
          </p>
          <h2 className="font-display mt-3 text-4xl leading-none">USERS</h2>
          <p className="mt-3 max-w-md text-sm text-muted-foreground">
            Disable an account and every bot they own comes off the wire.
          </p>
        </div>
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search name or email"
          className="sm:max-w-xs"
          aria-label="Search users"
        />
      </div>

      <div className="border border-border bg-[var(--surface)]">
        <div className="hidden grid-cols-[1.2fr_1.4fr_5rem_7rem_7rem] gap-4 border-b border-border px-5 py-3 text-[10px] tracking-wider text-muted-foreground uppercase sm:grid">
          <span>Name</span>
          <span>Email</span>
          <span>Bots</span>
          <span>Status</span>
          <span className="text-right">Action</span>
        </div>
        {filtered.map((user) => (
          <div
            key={user.id}
            className="grid gap-3 border-b border-border px-5 py-4 last:border-0 sm:grid-cols-[1.2fr_1.4fr_5rem_7rem_7rem] sm:items-center sm:gap-4"
          >
            <div>
              <p className="font-medium">{user.name}</p>
              <p className="font-mono text-[11px] text-muted-foreground sm:hidden">
                {user.email}
              </p>
            </div>
            <p className="hidden font-mono text-xs text-muted-foreground sm:block">
              {user.email}
            </p>
            <p className="font-mono text-sm tabular-nums">{user.botCount}</p>
            <p
              className={`text-xs tracking-wider uppercase ${
                user.disabled ? "text-[#f87171]" : "text-[var(--success)]"
              }`}
            >
              {user.disabled ? "Off" : "Live"}
            </p>
            <div className="sm:text-right">
              <button
                type="button"
                onClick={() => toggleDisabled(user.id)}
                className="text-xs tracking-wider text-foreground uppercase underline-offset-4 hover:text-[var(--accent-brand)] hover:underline"
                aria-label={user.disabled ? `Enable ${user.name}` : `Disable ${user.name}`}
              >
                {user.disabled ? "Enable" : "Disable"}
              </button>
            </div>
          </div>
        ))}
        {filtered.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-muted-foreground">
            No users match that search.
          </p>
        ) : null}
      </div>
    </div>
  );
}
