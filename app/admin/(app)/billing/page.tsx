"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ApiError } from "@/lib/api";
import {
  fiatToStoredCredits,
  formatCredits,
  fromStoredCredits,
} from "@/lib/credits";
import { UserCombobox } from "@/components/admin/user-combobox";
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
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  useAdjustUserBalance,
  useCreateDepositMethod,
  useDeleteBillingRate,
  useDeleteDepositMethod,
  useUpdateBillingRate,
  useUpdateBotPrice,
  useUpdateDepositMethod,
  useUpsertBillingRate,
} from "@/services/admin/mutations";
import {
  useAdminBillingDeposits,
  useAdminBillingRates,
  useAdminBotPrice,
  useAdminDepositMethods,
} from "@/services/admin/queries";

function errorMessage(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}

export default function AdminBillingPage() {
  const ratesQuery = useAdminBillingRates();
  const methodsQuery = useAdminDepositMethods();
  const priceQuery = useAdminBotPrice();
  const depositsQuery = useAdminBillingDeposits();

  const upsertRate = useUpsertBillingRate();
  const updateRate = useUpdateBillingRate();
  const deleteRate = useDeleteBillingRate();
  const createMethod = useCreateDepositMethod();
  const updateMethod = useUpdateDepositMethod();
  const deleteMethod = useDeleteDepositMethod();
  const updatePrice = useUpdateBotPrice();
  const adjust = useAdjustUserBalance();

  const [rateCode, setRateCode] = useState("NGN");
  const [fiatPerCredit, setFiatPerCredit] = useState("1");
  const [methodName, setMethodName] = useState("Paystack (NGN)");
  const [methodFiat, setMethodFiat] = useState("NGN");
  const [creditsPerPeriod, setCreditsPerPeriod] = useState("");
  const [periodDays, setPeriodDays] = useState("");
  const [adjustUserId, setAdjustUserId] = useState("");
  const [adjustKind, setAdjustKind] = useState<"credit" | "debit">("credit");
  const [adjustAmount, setAdjustAmount] = useState("");
  const [adjustNote, setAdjustNote] = useState("");

  const rates = ratesQuery.data?.rates ?? [];
  const methods = methodsQuery.data?.methods ?? [];
  const botPrice = priceQuery.data?.botPrice;
  const deposits = depositsQuery.data?.deposits ?? [];

  const fiatPerCreditNum = Number(fiatPerCredit);
  const creditsPerUnitPreview =
    Number.isFinite(fiatPerCreditNum) && fiatPerCreditNum > 0
      ? 1 / fiatPerCreditNum
      : null;
  const sampleDeposit = 10_000;
  const sampleCredits =
    creditsPerUnitPreview !== null
      ? fiatToStoredCredits(sampleDeposit, creditsPerUnitPreview)
      : null;

  function saveRate() {
    const perCredit = Number(fiatPerCredit);
    if (!rateCode.trim() || !Number.isFinite(perCredit) || perCredit <= 0) {
      toast.error("Code and positive fiat amount per credit required");
      return;
    }
    const creditsPerUnit = 1 / perCredit;
    upsertRate.mutate(
      {
        code: rateCode.trim().toUpperCase(),
        creditsPerUnit,
        isActive: true,
      },
      {
        onSuccess: () => toast.success("Rate saved"),
        onError: (error) => toast.error(errorMessage(error, "Could not save rate")),
      },
    );
  }

  function savePrice() {
    const displayCredits = Number(
      creditsPerPeriod ||
        (botPrice ? fromStoredCredits(botPrice.creditsPerPeriod) : ""),
    );
    const days = Number(periodDays || botPrice?.periodDays);
    if (!Number.isFinite(displayCredits) || displayCredits <= 0) {
      toast.error("Credits per period must be positive");
      return;
    }
    updatePrice.mutate(
      { creditsPerPeriod: displayCredits, periodDays: days },
      {
        onSuccess: () => toast.success("Bot price updated"),
        onError: (error) => toast.error(errorMessage(error, "Could not update price")),
      },
    );
  }

  function submitAdjust() {
    const magnitude = Math.abs(Number(adjustAmount));
    if (!adjustUserId.trim() || !Number.isFinite(magnitude) || magnitude === 0) {
      toast.error("Select a user and enter a positive credit amount");
      return;
    }
    const amount = adjustKind === "debit" ? -magnitude : magnitude;
    adjust.mutate(
      {
        userId: adjustUserId.trim(),
        amount,
        ...(adjustNote.trim() ? { note: adjustNote.trim() } : {}),
      },
      {
        onSuccess: (result) => {
          toast.success(`Balance now ${formatCredits(result.balance)}`);
          setAdjustAmount("");
          setAdjustNote("");
        },
        onError: (error) => toast.error(errorMessage(error, "Adjust failed")),
      },
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div>
        <p className="text-xs tracking-[0.2em] text-[var(--accent-brand)] uppercase">
          {"// wallet"}
        </p>
        <h2 className="font-display mt-3 text-4xl leading-none">BILLING</h2>
        <p className="mt-3 max-w-md text-sm text-muted-foreground">
          Rates, deposit methods, spinup price, deposits, and manual balance
          adjusts.
        </p>
      </div>

      <Tabs defaultValue="rates" className="gap-6">
        <TabsList variant="line" className="w-full justify-start overflow-x-auto">
          <TabsTrigger value="rates">Rates</TabsTrigger>
          <TabsTrigger value="methods">Deposit methods</TabsTrigger>
          <TabsTrigger value="price">Bot price</TabsTrigger>
          <TabsTrigger value="deposits">Deposits</TabsTrigger>
          <TabsTrigger value="adjust">Adjust</TabsTrigger>
        </TabsList>

        <TabsContent value="rates" className="space-y-6">
          <div className="space-y-4 border border-border bg-[var(--surface)] p-5">
            <div className="grid gap-4 sm:grid-cols-3">
              <div className="space-y-2">
                <Label className="text-xs tracking-wider uppercase">
                  Currency code
                </Label>
                <Input
                  value={rateCode}
                  onChange={(e) => setRateCode(e.target.value)}
                  placeholder="NGN"
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label className="text-xs tracking-wider uppercase">
                  Price of 1 Credit ({rateCode.trim().toUpperCase() || "fiat"})
                </Label>
                <div className="flex items-center gap-3">
                  <span className="shrink-0 text-sm text-muted-foreground">
                    1 Credit =
                  </span>
                  <Input
                    value={fiatPerCredit}
                    onChange={(e) => setFiatPerCredit(e.target.value)}
                    inputMode="decimal"
                    className="max-w-xs"
                  />
                  <span className="shrink-0 text-sm tracking-wider text-muted-foreground uppercase">
                    {rateCode.trim().toUpperCase() || "—"}
                  </span>
                </div>
              </div>
            </div>
            {sampleCredits !== null ? (
              <p className="text-sm text-muted-foreground">
                Example: deposit{" "}
                <span className="font-mono text-foreground">
                  {sampleDeposit.toLocaleString()}{" "}
                  {rateCode.trim().toUpperCase() || "fiat"}
                </span>{" "}
                →{" "}
                <span className="font-semibold text-foreground">
                  {formatCredits(sampleCredits)} Credits
                </span>
              </p>
            ) : (
              <p className="text-sm text-[#f87171]">
                Enter a positive amount for 1 Credit.
              </p>
            )}
            <Button onClick={saveRate} disabled={upsertRate.isPending}>
              Save rate
            </Button>
          </div>
          <div className="border border-border bg-[var(--surface)]">
            {rates.map((rate) => {
              const perCredit =
                rate.creditsPerUnit > 0 ? 1 / rate.creditsPerUnit : 0;
              return (
                <div
                  key={rate.code}
                  className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 last:border-0"
                >
                  <button
                    type="button"
                    className="text-left"
                    onClick={() => {
                      setRateCode(rate.code);
                      setFiatPerCredit(
                        Number.isFinite(perCredit) && perCredit > 0
                          ? String(Number(perCredit.toPrecision(12)))
                          : "1",
                      );
                    }}
                  >
                    <p className="font-mono text-sm">{rate.code}</p>
                    <p className="text-xs text-muted-foreground">
                      1 Credit ={" "}
                      <span className="font-mono text-foreground">
                        {perCredit.toLocaleString(undefined, {
                          maximumFractionDigits: 8,
                        })}{" "}
                        {rate.code}
                      </span>
                      {" · "}
                      {rate.isActive ? "active" : "off"}
                    </p>
                  </button>
                  <div className="flex gap-3">
                    <button
                      type="button"
                      className="text-xs tracking-wider uppercase hover:text-[var(--accent-brand)]"
                      onClick={() =>
                        updateRate.mutate(
                          { code: rate.code, isActive: !rate.isActive },
                          {
                            onSuccess: () => toast.success("Rate toggled"),
                            onError: (error) =>
                              toast.error(errorMessage(error, "Toggle failed")),
                          },
                        )
                      }
                    >
                      {rate.isActive ? "Disable" : "Enable"}
                    </button>
                    <button
                      type="button"
                      className="text-xs tracking-wider uppercase text-[#f87171]"
                      onClick={() =>
                        deleteRate.mutate(rate.code, {
                          onSuccess: () => toast.success("Rate deleted"),
                          onError: (error) =>
                            toast.error(errorMessage(error, "Delete failed")),
                        })
                      }
                    >
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
            {!ratesQuery.isPending && rates.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-muted-foreground">
                No rates.
              </p>
            ) : null}
          </div>
        </TabsContent>

        <TabsContent value="methods" className="space-y-6">
          <div className="grid gap-4 border border-border bg-[var(--surface)] p-5 sm:grid-cols-3">
            <div className="space-y-2">
              <Label className="text-xs tracking-wider uppercase">Name</Label>
              <Input value={methodName} onChange={(e) => setMethodName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label className="text-xs tracking-wider uppercase">Fiat</Label>
              <Input value={methodFiat} onChange={(e) => setMethodFiat(e.target.value)} />
            </div>
            <div className="flex items-end">
              <Button
                onClick={() =>
                  createMethod.mutate(
                    {
                      name: methodName.trim(),
                      provider: "paystack",
                      fiatCode: methodFiat.trim().toUpperCase(),
                      isEnabled: true,
                    },
                    {
                      onSuccess: () => toast.success("Method created"),
                      onError: (error) =>
                        toast.error(errorMessage(error, "Create failed")),
                    },
                  )
                }
                disabled={createMethod.isPending}
              >
                Add Paystack
              </Button>
            </div>
          </div>
          <div className="border border-border bg-[var(--surface)]">
            {methods.map((method) => (
              <div
                key={method.id}
                className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-5 py-4 last:border-0"
              >
                <div>
                  <p>{method.name}</p>
                  <p className="font-mono text-xs text-muted-foreground">
                    {method.provider} · {method.fiatCode} ·{" "}
                    {method.isEnabled ? "enabled" : "disabled"}
                  </p>
                </div>
                <div className="flex gap-3">
                  <button
                    type="button"
                    className="text-xs tracking-wider uppercase hover:text-[var(--accent-brand)]"
                    onClick={() =>
                      updateMethod.mutate(
                        { id: method.id, isEnabled: !method.isEnabled },
                        {
                          onSuccess: () => toast.success("Method toggled"),
                          onError: (error) =>
                            toast.error(errorMessage(error, "Toggle failed")),
                        },
                      )
                    }
                  >
                    {method.isEnabled ? "Disable" : "Enable"}
                  </button>
                  <button
                    type="button"
                    className="text-xs tracking-wider uppercase text-[#f87171]"
                    onClick={() =>
                      deleteMethod.mutate(method.id, {
                        onSuccess: () => toast.success("Method deleted"),
                        onError: (error) =>
                          toast.error(errorMessage(error, "Delete failed")),
                      })
                    }
                  >
                    Delete
                  </button>
                </div>
              </div>
            ))}
          </div>
        </TabsContent>

        <TabsContent value="price" className="space-y-6">
          <div className="grid gap-4 border border-border bg-[var(--surface)] p-5 sm:grid-cols-3">
            <div className="space-y-2">
              <Label className="text-xs tracking-wider uppercase">
                Credits / period
              </Label>
              <Input
                value={creditsPerPeriod}
                placeholder={String(
                  botPrice
                    ? fromStoredCredits(botPrice.creditsPerPeriod)
                    : 10_000,
                )}
                onChange={(e) => setCreditsPerPeriod(e.target.value)}
                inputMode="decimal"
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs tracking-wider uppercase">Period days</Label>
              <Input
                value={periodDays}
                placeholder={String(botPrice?.periodDays ?? 30)}
                onChange={(e) => setPeriodDays(e.target.value)}
                inputMode="numeric"
              />
            </div>
            <div className="flex items-end">
              <Button onClick={savePrice} disabled={updatePrice.isPending}>
                Save price
              </Button>
            </div>
          </div>
          {botPrice ? (
            <p className="text-sm text-muted-foreground">
              Current: {formatCredits(botPrice.creditsPerPeriod)} Credits /{" "}
              {botPrice.periodDays} days
            </p>
          ) : null}
        </TabsContent>

        <TabsContent value="deposits">
          <div className="border border-border bg-[var(--surface)]">
            <div className="hidden grid-cols-[1fr_1fr_6rem_6rem_5rem] gap-4 border-b border-border px-5 py-3 text-[10px] tracking-wider text-muted-foreground uppercase sm:grid">
              <span>User</span>
              <span>Reference</span>
              <span>Fiat</span>
              <span>Credits</span>
              <span>Status</span>
            </div>
            {deposits.map((deposit) => (
              <div
                key={deposit.id}
                className="grid gap-2 border-b border-border px-5 py-4 last:border-0 sm:grid-cols-[1fr_1fr_6rem_6rem_5rem] sm:items-center"
              >
                <div>
                  <p className="text-sm">{deposit.userName}</p>
                  <p className="font-mono text-[11px] text-muted-foreground">
                    {deposit.userEmail}
                  </p>
                </div>
                <p className="truncate font-mono text-xs">{deposit.providerReference}</p>
                <p className="font-mono text-sm">
                  {deposit.fiatAmount} {deposit.fiatCode}
                </p>
                <p className="font-mono text-sm">
                  {formatCredits(deposit.creditsAmount)}
                </p>
                <p className="text-xs tracking-wider uppercase">{deposit.status}</p>
              </div>
            ))}
            {!depositsQuery.isPending && deposits.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-muted-foreground">
                No deposits yet.
              </p>
            ) : null}
          </div>
        </TabsContent>

        <TabsContent value="adjust" className="space-y-6">
          <div className="grid gap-4 border border-border bg-[var(--surface)] p-5 sm:grid-cols-2">
            <div className="space-y-2 sm:col-span-2">
              <Label className="text-xs tracking-wider uppercase">User</Label>
              <UserCombobox
                value={adjustUserId}
                onValueChange={setAdjustUserId}
              />
            </div>
            <div className="space-y-2">
              <Label className="text-xs tracking-wider uppercase">Type</Label>
              <Select
                value={adjustKind}
                onValueChange={(value) =>
                  setAdjustKind(value === "debit" ? "debit" : "credit")
                }
              >
                <SelectTrigger className="w-full rounded-none">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="credit">Credit</SelectItem>
                  <SelectItem value="debit">Debit</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-xs tracking-wider uppercase">
                Amount (Credits, decimals OK)
              </Label>
              <Input
                value={adjustAmount}
                onChange={(e) => setAdjustAmount(e.target.value)}
                inputMode="decimal"
                placeholder="e.g. 10.5"
              />
            </div>
            <div className="space-y-2 sm:col-span-2">
              <Label className="text-xs tracking-wider uppercase">Note</Label>
              <Input
                value={adjustNote}
                onChange={(e) => setAdjustNote(e.target.value)}
              />
            </div>
            <div>
              <Button onClick={submitAdjust} disabled={adjust.isPending}>
                Apply {adjustKind}
              </Button>
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
