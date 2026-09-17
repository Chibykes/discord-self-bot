"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, ChevronsUpDown } from "lucide-react";
import { cn } from "cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useAdminUsers } from "@/services/admin/queries";
import type { AdminUser } from "@/services/admin/types";

type UserComboboxProps = {
  value: string;
  onValueChange: (userId: string) => void;
  placeholder?: string;
  disabled?: boolean;
  id?: string;
  allowSystem?: boolean;
  systemValue?: string;
  systemLabel?: string;
  excludeDisabled?: boolean;
};

export function UserCombobox({
  value,
  onValueChange,
  placeholder = "Search email, name, or id",
  disabled,
  id,
  allowSystem = false,
  systemValue = "system",
  systemLabel = "System",
  excludeDisabled = false,
}: UserComboboxProps) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [debounced, setDebounced] = useState("");

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(search.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [search]);

  const usersQuery = useAdminUsers({
    q: debounced || undefined,
    limit: 50,
  });
  const users = useMemo(() => {
    const list = usersQuery.data?.users ?? [];
    return excludeDisabled ? list.filter((user) => !user.disabled) : list;
  }, [excludeDisabled, usersQuery.data?.users]);

  const selected = useMemo(
    () => users.find((user) => user.id === value),
    [users, value],
  );

  const isSystem = allowSystem && value === systemValue;

  // Keep label for selected user even if not in current search results
  const [cached, setCached] = useState<AdminUser | null>(null);
  useEffect(() => {
    if (isSystem || !value) {
      setCached(null);
      return;
    }
    if (selected) setCached(selected);
  }, [selected, value, isSystem]);

  const display = selected ?? cached;

  function pickSystem() {
    onValueChange(systemValue);
    setCached(null);
    setOpen(false);
    setSearch("");
  }

  function pick(user: AdminUser) {
    onValueChange(user.id);
    setCached(user);
    setOpen(false);
    setSearch("");
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button
          id={id}
          type="button"
          variant="outline"
          role="combobox"
          aria-expanded={open}
          disabled={disabled}
          className="min-h-10 h-auto w-full justify-between rounded-none border-border px-3 py-2 font-normal normal-case tracking-normal"
        >
          {isSystem ? (
            <span className="truncate text-left">{systemLabel}</span>
          ) : display ? (
            <span className="flex min-w-0 flex-col items-start gap-0.5 text-left">
              <span className="truncate">{display.email}</span>
              <span className="truncate text-[11px] text-muted-foreground">
                {display.name}
              </span>
            </span>
          ) : (
            <span className="text-muted-foreground">{placeholder}</span>
          )}
          <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent
        align="start"
        className="w-[var(--radix-popover-trigger-width)] border border-border bg-[var(--surface)] p-0"
      >
        <div className="border-b border-border p-2">
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={placeholder}
            className="h-9"
            autoFocus
          />
        </div>
        <div className="max-h-64 overflow-y-auto">
          {allowSystem ? (
            <button
              type="button"
              className={cn(
                "flex w-full items-center gap-2 border-b border-border px-3 py-2.5 text-left transition-colors hover:bg-muted/60",
                isSystem && "bg-muted/40",
              )}
              onClick={pickSystem}
            >
              <Check
                className={cn(
                  "size-4 shrink-0",
                  isSystem ? "opacity-100" : "opacity-0",
                )}
              />
              <span className="text-sm">{systemLabel}</span>
            </button>
          ) : null}
          {usersQuery.isPending ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
              Loading…
            </p>
          ) : users.length === 0 ? (
            <p className="px-3 py-6 text-center text-sm text-muted-foreground">
              No users found.
            </p>
          ) : (
            users.map((user) => {
              const active = user.id === value;
              return (
                <button
                  key={user.id}
                  type="button"
                  className={cn(
                    "flex w-full items-start gap-2 px-3 py-2.5 text-left transition-colors hover:bg-muted/60",
                    active && "bg-muted/40",
                  )}
                  onClick={() => pick(user)}
                >
                  <Check
                    className={cn(
                      "mt-0.5 size-4 shrink-0",
                      active ? "opacity-100" : "opacity-0",
                    )}
                  />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm">{user.email}</span>
                    <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                      {user.name}
                    </span>
                    <span className="mt-0.5 block truncate font-mono text-[10px] text-muted-foreground">
                      {user.id}
                    </span>
                  </span>
                </button>
              );
            })
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
