"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { ApiError } from "@/lib/api";
import { fiatToStoredCredits, formatCredits } from "@/lib/credits";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useCreateMyDeposit, useVerifyMyDeposit } from "@/services/me/mutations";
import { useMe, useMyBilling, useMyBots, useMyWallet } from "@/services/me/queries";

function errorMessage(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}

function PaystackReturnHandler() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const verifyDeposit = useVerifyMyDeposit();
  const started = useRef(false);

  const reference =
    searchParams.get("reference")?.trim() ||
    searchParams.get("trxref")?.trim() ||
    "";

  useEffect(() => {
    if (!reference || started.current) return;
    started.current = true;

    verifyDeposit.mutate(
      { reference },
      {
        onSuccess: (result) => {
          const credits = formatCredits(result.deposit.credited);
          toast.success(
            result.deposit.alreadyCredited
              ? `Deposit already credited (+${credits} Credits)`
              : `Deposit credited (+${credits} Credits)`,
          );
          router.replace(pathname);
        },
        onError: (error) => {
          toast.error(errorMessage(error, "Could not confirm Paystack payment"));
          router.replace(pathname);
        },
      },
    );
    // Run once per reference from Paystack redirect query.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reference]);

  if (!reference) return null;

  return (
    <div className="mx-auto mb-6 max-w-3xl">
      <p className="border border-border bg-[var(--surface)] px-4 py-3 text-sm text-muted-foreground">
        {verifyDeposit.isPending || (!verifyDeposit.isSuccess && !verifyDeposit.isError)
          ? "Confirming Paystack payment…"
          : verifyDeposit.isError
            ? "Payment confirmation failed."
            : "Payment confirmed."}
      </p>
    </div>
  );
}

function AccountContent() {
  const me = useMe();
  const botsQuery = useMyBots();
  const wallet = useMyWallet();
  const billing = useMyBilling();
  const createDeposit = useCreateMyDeposit();
  const user = me.data?.user;
  const bots = botsQuery.data?.bots ?? [];
  const methods = billing.data?.depositMethods ?? [];
  const balance = wallet.data?.balance ?? user?.creditBalance ?? 0;
  const ledger = wallet.data?.ledger ?? [];

  const [methodId, setMethodId] = useState("");
  const [fiatAmount, setFiatAmount] = useState("10000");

  const selectedMethod = useMemo(
    () => methods.find((method) => method.id === (methodId || methods[0]?.id)),
    [methodId, methods],
  );

  const rate = billing.data?.rates.find(
    (entry) => entry.code === selectedMethod?.fiatCode,
  );
  const amount = Number(fiatAmount);
  const creditsPreview =
    Number.isFinite(amount) && rate
      ? fiatToStoredCredits(amount, rate.creditsPerUnit)
      : 0;

  const rows = [
    { label: "Name", value: user?.name ?? "—" },
    { label: "Email", value: user?.email ?? "—" },
    { label: "Status", value: user?.disabled ? "Disabled" : user ? "Active" : "—" },
    { label: "Credits", value: formatCredits(balance) },
    { label: "Bots", value: String(user?.botCount ?? bots.length) },
    { label: "Local id", value: user?.id ?? "—" },
  ];

  function fund() {
    const method = selectedMethod?.id;
    if (!method) {
      toast.error("No deposit method available");
      return;
    }
    if (!Number.isFinite(amount) || amount < 100) {
      toast.error("Amount must be at least 100");
      return;
    }
    createDeposit.mutate(
      { methodId: method, fiatAmount: amount },
      {
        onSuccess: (result) => {
          window.location.href = result.deposit.authorizationUrl;
        },
        onError: (error) => toast.error(errorMessage(error, "Could not start deposit")),
      },
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <p className="text-xs tracking-[0.2em] text-[var(--accent-brand)] uppercase">
          {"// account"}
        </p>
        <h2 className="font-display mt-3 text-4xl leading-none">PROFILE</h2>
        <p className="mt-3 max-w-md text-sm text-muted-foreground">
          Local account for bots. Fund Credits via Paystack. Credits are
          non-withdrawable.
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

      <section className="space-y-4 border border-border bg-[var(--surface)] p-5">
        <div>
          <h3 className="font-display text-2xl">FUND CREDITS</h3>
          <p className="mt-2 text-sm text-muted-foreground">
            After Paystack, we verify the payment on return and credit your wallet.
            Webhooks are a backup. No cash-out.
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-2">
            <Label className="text-xs tracking-wider uppercase">Method</Label>
            <Select
              value={methodId || methods[0]?.id || ""}
              onValueChange={setMethodId}
            >
              <SelectTrigger className="w-full rounded-none">
                <SelectValue placeholder="Select method" />
              </SelectTrigger>
              <SelectContent>
                {methods.map((method) => (
                  <SelectItem key={method.id} value={method.id}>
                    {method.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label className="text-xs tracking-wider uppercase">
              Amount ({selectedMethod?.fiatCode ?? "NGN"})
            </Label>
            <Input
              value={fiatAmount}
              onChange={(e) => setFiatAmount(e.target.value)}
              inputMode="decimal"
            />
          </div>
        </div>
        <p className="text-sm text-muted-foreground">
          You get about {formatCredits(creditsPreview)} Credits.
        </p>
        <Button
          onClick={fund}
          disabled={createDeposit.isPending || user?.disabled || methods.length === 0}
        >
          Continue to Paystack
        </Button>
      </section>

      <section className="border border-border bg-[var(--surface)]">
        <div className="border-b border-border px-5 py-3 text-[10px] tracking-wider text-muted-foreground uppercase">
          Ledger
        </div>
        {ledger.map((entry) => (
          <div
            key={entry.id}
            className="grid gap-1 border-b border-border px-5 py-4 last:border-0 sm:grid-cols-[7rem_1fr_auto]"
          >
            <p
              className={`font-mono text-sm ${
                entry.amount >= 0 ? "text-[var(--success)]" : "text-[#f87171]"
              }`}
            >
              {entry.amount >= 0 ? "+" : ""}
              {formatCredits(entry.amount)}
            </p>
            <div>
              <p className="text-sm tracking-wider uppercase">{entry.type}</p>
              <p className="font-mono text-[11px] text-muted-foreground">
                bal {formatCredits(entry.balanceAfter)}
                {entry.reference ? ` · ${entry.reference}` : ""}
              </p>
            </div>
            <p className="text-xs text-muted-foreground">
              {new Date(entry.createdAt).toLocaleString()}
            </p>
          </div>
        ))}
        {!wallet.isPending && ledger.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-muted-foreground">
            No ledger moves yet.
          </p>
        ) : null}
      </section>
    </div>
  );
}

export default function AccountPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-3xl text-sm text-muted-foreground">
          Loading account…
        </div>
      }
    >
      <PaystackReturnHandler />
      <AccountContent />
    </Suspense>
  );
}
