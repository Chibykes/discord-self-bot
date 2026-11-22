"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useUpdateNonecapSetting } from "@/services/admin/mutations";
import { useAdminNonecapSetting } from "@/services/admin/queries";

function errorMessage(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}

export default function AdminSettingsPage() {
  const settingQuery = useAdminNonecapSetting();
  const updateSetting = useUpdateNonecapSetting();
  const [apiKey, setApiKey] = useState("");

  const setting = settingQuery.data?.setting;

  useEffect(() => {
    setApiKey("");
  }, [setting?.updatedAt, setting?.source]);

  function save() {
    updateSetting.mutate(
      { apiKey },
      {
        onSuccess: (data) => {
          setApiKey("");
          toast.success(
            data.setting.source === "database"
              ? "NoneCap API key saved to database"
              : data.setting.source === "env"
                ? "Database key cleared — using env fallback"
                : "NoneCap API key cleared",
          );
        },
        onError: (error) =>
          toast.error(errorMessage(error, "Could not update NoneCap key")),
      },
    );
  }

  function clearDb() {
    updateSetting.mutate(
      { apiKey: "" },
      {
        onSuccess: (data) => {
          setApiKey("");
          toast.success(
            data.setting.source === "env"
              ? "Database key cleared — using env fallback"
              : "NoneCap API key cleared",
          );
        },
        onError: (error) =>
          toast.error(errorMessage(error, "Could not clear NoneCap key")),
      },
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div>
        <p className="text-xs tracking-[0.2em] text-[var(--accent-brand)] uppercase">
          {"// runtime"}
        </p>
        <h2 className="font-display mt-3 text-4xl leading-none">SETTINGS</h2>
        <p className="mt-3 max-w-md text-sm text-muted-foreground">
          App-wide secrets used by the Discord runtime. Values are sealed with
          TOKEN_ENCRYPTION_KEY when set.
        </p>
      </div>

      {settingQuery.isError ? (
        <p className="text-sm text-[#f87171]">
          {errorMessage(settingQuery.error, "Could not load settings.")}
        </p>
      ) : null}

      <section className="border border-border bg-[var(--surface)]">
        <div className="border-b border-border px-5 py-3 text-[10px] tracking-wider text-muted-foreground uppercase">
          NoneCap captcha solver
        </div>
        <div className="grid gap-5 px-5 py-5">
          <p className="text-sm text-muted-foreground">
            Used when Discord challenges friend-welcome DMs with hCaptcha.
            Database key overrides{" "}
            <code className="font-mono text-xs">NONECAP_API_KEY</code> env.
            Leave blank and save to clear the DB value.
          </p>

          <dl className="grid gap-4 sm:grid-cols-2">
            <div>
              <dt className="text-[10px] tracking-wider text-muted-foreground uppercase">
                Current
              </dt>
              <dd className="mt-1 font-mono text-sm">
                {settingQuery.isPending
                  ? "…"
                  : setting?.maskedValue || "Not set"}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] tracking-wider text-muted-foreground uppercase">
                Source
              </dt>
              <dd className="mt-1 text-sm tracking-wider uppercase">
                {settingQuery.isPending ? "…" : setting?.source ?? "none"}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[10px] tracking-wider text-muted-foreground uppercase">
                Updated
              </dt>
              <dd className="mt-1 text-sm">
                {setting?.updatedAt
                  ? new Date(setting.updatedAt).toLocaleString()
                  : "—"}
              </dd>
            </div>
          </dl>

          <div className="space-y-2">
            <Label
              htmlFor="nonecapApiKey"
              className="text-xs tracking-wider uppercase"
            >
              New API key
            </Label>
            <Input
              id="nonecapApiKey"
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              className="font-mono"
              autoComplete="off"
              placeholder="nc_live_…"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              onClick={save}
              disabled={updateSetting.isPending || !apiKey.trim()}
            >
              {updateSetting.isPending ? "Saving…" : "Save key"}
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={clearDb}
              disabled={
                updateSetting.isPending || setting?.source !== "database"
              }
            >
              Clear database key
            </Button>
          </div>
        </div>
      </section>
    </div>
  );
}
