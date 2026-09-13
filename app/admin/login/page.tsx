"use client";

import { useActionState } from "react";
import { loginAdmin, type AdminLoginState } from "./actions";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ThemePicker } from "@/components/admin/theme-picker";
import { Brand } from "@/components/site/brand";

const initialState: AdminLoginState = {};

export default function AdminLoginPage() {
  const [state, formAction, pending] = useActionState(loginAdmin, initialState);

  return (
    <div className="bg-grid flex min-h-screen flex-col">
      <header className="flex items-center justify-between border-b border-border px-6 py-5">
        <Brand />
        <ThemePicker />
      </header>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 py-16">
        <p className="text-xs tracking-[0.2em] text-[var(--accent-brand)] uppercase">
          // admin gate
        </p>
        <h1 className="font-display mt-4 text-4xl leading-none">
          SIGN IN
        </h1>
        <p className="mt-3 text-sm text-muted-foreground">
          Password only. Clerk accounts cannot open this console.
        </p>
        <form action={formAction} className="mt-8 space-y-5 border border-border bg-[var(--surface)] p-5">
          <div className="space-y-2">
            <Label htmlFor="password" className="text-xs tracking-wider uppercase">
              Password
            </Label>
            <Input
              id="password"
              name="password"
              type="password"
              autoComplete="current-password"
              required
              aria-invalid={Boolean(state.error)}
              aria-describedby={state.error ? "login-error" : undefined}
            />
          </div>
          {state.error ? (
            <p id="login-error" role="alert" className="text-sm text-[#f87171]">
              {state.error}
            </p>
          ) : null}
          <button
            type="submit"
            disabled={pending}
            className="w-full bg-[var(--accent-brand)] px-6 py-3 text-sm font-medium text-white transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50"
          >
            {pending ? "Checking…" : "Enter console"}
          </button>
        </form>
        <p className="mt-6 font-mono text-xs text-muted-foreground">
          <span className="text-[var(--accent-brand)]">$</span> auth admin --session 12h{" "}
          <span className="animate-pulse">▍</span>
        </p>
      </main>
    </div>
  );
}
