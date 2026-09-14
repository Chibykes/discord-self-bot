"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft2, Eye, EyeSlash } from "iconsax-react";
import { toast } from "sonner";
import { ApiError } from "@/lib/api";
import { BotControls, statusClass } from "@/components/admin/bot-controls";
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
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { useSetMyBotStatus, useUpdateMyBot } from "@/services/me/mutations";
import { useMe, useMyBot, useMyLogs } from "@/services/me/queries";
import type { UserBotAction } from "@/services/me";
import type { AdminBotDetail } from "@/services/admin/types";

const EXPIRY_PRESETS = [30, 60, 90] as const;

function errorMessage(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}

function expiryInDays(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function toDatetimeLocal(iso: string | null) {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function maskSecret(value: string | null) {
  if (!value) return "—";
  if (value.length <= 4) return "••••";
  return `••••${value.slice(-4)}`;
}

function formFromBot(bot: AdminBotDetail) {
  return {
    guildId: bot.guildId ?? "",
    channelId: bot.channelId ?? "",
    discordToken: "",
    notificationMethod: bot.notificationMethod,
    telegramBotToken: bot.telegramBotToken ?? "",
    telegramChatId: bot.telegramChatId ?? "",
    expiresAt: toDatetimeLocal(bot.expiresAt),
  };
}

function levelClass(level: string) {
  if (level === "error") return "text-[#f87171]";
  if (level === "warn") return "text-[var(--accent-brand)]";
  return "text-[var(--success)]";
}

export default function UserBotPage() {
  const params = useParams<{ id: string }>();
  const id = Number(params.id);
  const validId = Number.isInteger(id);
  const me = useMe();
  const locked = me.data?.user.disabled === true;
  const botQuery = useMyBot(id, validId);
  const logsQuery = useMyLogs(
    { botId: validId ? id : -1, limit: 50 },
    { refetchInterval: 10_000 },
  );
  const updateBot = useUpdateMyBot();
  const setStatus = useSetMyBotStatus();
  const bot = botQuery.data?.bot;
  const logs = validId ? (logsQuery.data?.logs ?? []) : [];
  const [form, setForm] = useState<ReturnType<typeof formFromBot> | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const [showToken, setShowToken] = useState(false);

  function openEdit() {
    if (!bot) return;
    setForm(formFromBot(bot));
    setEditOpen(true);
  }

  function changeStatus(botId: number, action: UserBotAction) {
    setStatus.mutate(
      { id: botId, action },
      {
        onSuccess: (result) =>
          toast.success(
            action === "pause"
              ? `Bot #${botId} paused`
              : `Bot #${botId} marked ${result.bot.status}`,
          ),
        onError: (error) => toast.error(errorMessage(error, "Could not update bot")),
      },
    );
  }

  function save() {
    if (!form || !bot) return;
    if (!form.notificationMethod || !form.expiresAt) {
      toast.error("Notify method and expiry are required");
      return;
    }
    if (!form.guildId.trim() && !form.channelId.trim()) {
      toast.error("Guild id or channel id is required");
      return;
    }
    const expiry = new Date(form.expiresAt);
    if (Number.isNaN(expiry.getTime())) {
      toast.error("Expiry date is invalid");
      return;
    }

    updateBot.mutate(
      {
        id: bot.id,
        notificationMethod: form.notificationMethod,
        expiresAt: expiry.toISOString(),
        guildId: form.guildId.trim(),
        channelId: form.channelId.trim(),
        telegramBotToken: form.telegramBotToken.trim(),
        telegramChatId: form.telegramChatId.trim(),
        ...(form.discordToken.trim() ? { discordToken: form.discordToken.trim() } : {}),
      },
      {
        onSuccess: () => {
          setEditOpen(false);
          toast.success(`Bot #${bot.id} updated`);
        },
        onError: (error) => toast.error(errorMessage(error, "Could not update bot")),
      },
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div>
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-2 text-xs tracking-wider text-muted-foreground uppercase hover:text-[var(--accent-brand)]"
        >
          <ArrowLeft2 size={14} color="currentColor" aria-hidden />
          Bots
        </Link>
        <div className="mt-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-xs tracking-[0.2em] text-[var(--accent-brand)] uppercase">
              {"// yours"}
            </p>
            <h1 className="font-display mt-3 text-4xl leading-none">
              {validId ? `BOT #${id}` : "BOT"}
            </h1>
          </div>
          {bot ? (
            <div className="flex items-center gap-4">
              <p className={`text-xs tracking-wider uppercase ${statusClass(bot.status)}`}>
                {bot.status}
              </p>
              <Button
                variant="outline"
                onClick={openEdit}
                disabled={locked || bot.status === "disabled"}
              >
                Edit
              </Button>
              <BotControls
                id={bot.id}
                status={bot.status}
                scope="user"
                showManage={false}
                pending={locked || setStatus.isPending}
                onAction={(botId, action) => changeStatus(botId, action as UserBotAction)}
              />
            </div>
          ) : null}
        </div>
      </div>

      {!validId ? <p className="text-sm text-[#f87171]">Bot id is invalid.</p> : null}
      {botQuery.isError ? (
        <p className="text-sm text-[#f87171]">
          {errorMessage(botQuery.error, "Could not load bot.")}
        </p>
      ) : null}
      {validId && botQuery.isPending ? (
        <p className="text-sm text-muted-foreground">Loading bot.</p>
      ) : null}

      {bot ? (
        <section className="border border-border bg-[var(--surface)]">
          <div className="border-b border-border px-5 py-3 text-[10px] tracking-wider text-muted-foreground uppercase">
            Info
          </div>
          <dl className="grid gap-5 px-5 py-5 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <dt className="text-[10px] tracking-wider text-muted-foreground uppercase">
                Discord user
              </dt>
              <dd className="mt-1">{bot.discordDisplayName || "—"}</dd>
            </div>
            <div>
              <dt className="text-[10px] tracking-wider text-muted-foreground uppercase">
                Username
              </dt>
              <dd className="mt-1 font-mono text-sm">
                {bot.discordUsername ? `@${bot.discordUsername}` : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] tracking-wider text-muted-foreground uppercase">
                Discord user ID
              </dt>
              <dd className="mt-1 font-mono text-sm">{bot.discordUserId || "—"}</dd>
            </div>
            <div>
              <dt className="text-[10px] tracking-wider text-muted-foreground uppercase">
                Guild
              </dt>
              <dd className="mt-1 font-mono text-sm">{bot.guildId || "—"}</dd>
            </div>
            <div>
              <dt className="text-[10px] tracking-wider text-muted-foreground uppercase">
                Channel
              </dt>
              <dd className="mt-1 font-mono text-sm">{bot.channelId || "—"}</dd>
            </div>
            <div>
              <dt className="text-[10px] tracking-wider text-muted-foreground uppercase">
                Notify
              </dt>
              <dd className="mt-1 text-sm tracking-wider uppercase">{bot.notificationMethod}</dd>
            </div>
            <div>
              <dt className="text-[10px] tracking-wider text-muted-foreground uppercase">
                Expires
              </dt>
              <dd className="mt-1 text-sm">
                {bot.expiresAt ? new Date(bot.expiresAt).toLocaleString() : "—"}
              </dd>
            </div>
            <div className="sm:col-span-2">
              <dt className="text-[10px] tracking-wider text-muted-foreground uppercase">
                Discord token
              </dt>
              <dd className="mt-1 flex items-center gap-2 font-mono text-sm">
                <span>{showToken ? bot.discordToken : maskSecret(bot.discordToken)}</span>
                <button
                  type="button"
                  aria-label={showToken ? "Hide Discord token" : "Show Discord token"}
                  onClick={() => setShowToken((value) => !value)}
                  className="text-muted-foreground hover:text-[var(--accent-brand)]"
                >
                  {showToken ? (
                    <EyeSlash size={16} color="currentColor" aria-hidden />
                  ) : (
                    <Eye size={16} color="currentColor" aria-hidden />
                  )}
                </button>
              </dd>
            </div>
          </dl>
        </section>
      ) : null}

      <Sheet open={editOpen} onOpenChange={setEditOpen}>
        <SheetContent className="overflow-y-auto rounded-none border-border bg-[var(--surface)] sm:max-w-md">
          <SheetHeader>
            <SheetTitle className="font-display text-2xl">EDIT BOT</SheetTitle>
            <SheetDescription>Blank Discord token keeps the current token.</SheetDescription>
          </SheetHeader>
          {form ? (
            <div className="grid gap-4 px-4">
              <div className="space-y-2">
                <Label htmlFor="discordToken" className="text-xs tracking-wider uppercase">
                  Discord token
                </Label>
                <p className="text-[10px] text-muted-foreground">Blank keeps the current token.</p>
                <Input
                  id="discordToken"
                  type="password"
                  value={form.discordToken}
                  onChange={(e) => setForm({ ...form, discordToken: e.target.value })}
                  className="font-mono"
                  autoComplete="off"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="guildId" className="text-xs tracking-wider uppercase">
                  Guild ID
                </Label>
                <p className="text-[10px] text-muted-foreground">Guild or channel. One is required.</p>
                <Input
                  id="guildId"
                  value={form.guildId}
                  onChange={(e) => setForm({ ...form, guildId: e.target.value })}
                  className="font-mono"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="channelId" className="text-xs tracking-wider uppercase">
                  Channel ID
                </Label>
                <Input
                  id="channelId"
                  value={form.channelId}
                  onChange={(e) => setForm({ ...form, channelId: e.target.value })}
                  className="font-mono"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="method" className="text-xs tracking-wider uppercase">
                  Notify via
                </Label>
                <Select
                  value={form.notificationMethod}
                  onValueChange={(value) => setForm({ ...form, notificationMethod: value })}
                >
                  <SelectTrigger id="method" className="w-full rounded-none">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="discord">Discord</SelectItem>
                    <SelectItem value="telegram">Telegram</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="telegramToken" className="text-xs tracking-wider uppercase">
                  Telegram bot token
                </Label>
                <p className="text-[10px] text-muted-foreground">Optional</p>
                <Input
                  id="telegramToken"
                  type="password"
                  value={form.telegramBotToken}
                  onChange={(e) => setForm({ ...form, telegramBotToken: e.target.value })}
                  className="font-mono"
                  autoComplete="off"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="telegramChat" className="text-xs tracking-wider uppercase">
                  Telegram chat ID
                </Label>
                <p className="text-[10px] text-muted-foreground">Optional</p>
                <Input
                  id="telegramChat"
                  value={form.telegramChatId}
                  onChange={(e) => setForm({ ...form, telegramChatId: e.target.value })}
                  className="font-mono"
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="expiresAt" className="text-xs tracking-wider uppercase">
                  Expires
                </Label>
                <div className="flex gap-2">
                  {EXPIRY_PRESETS.map((days) => (
                    <button
                      key={days}
                      type="button"
                      onClick={() => setForm({ ...form, expiresAt: expiryInDays(days) })}
                      className="border border-border px-2 py-1 text-[10px] tracking-wider uppercase hover:text-[var(--accent-brand)]"
                    >
                      {days} days
                    </button>
                  ))}
                </div>
                <Input
                  id="expiresAt"
                  type="datetime-local"
                  required
                  value={form.expiresAt}
                  onChange={(e) => setForm({ ...form, expiresAt: e.target.value })}
                />
              </div>
            </div>
          ) : null}
          <SheetFooter>
            <Button onClick={save} disabled={updateBot.isPending || !form}>
              Save
            </Button>
          </SheetFooter>
        </SheetContent>
      </Sheet>

      {validId ? (
        <section className="border border-border bg-[var(--surface)] font-mono text-xs">
          <div className="flex items-center gap-1.5 border-b border-border px-4 py-3">
            <span className="h-2 w-2 bg-[#f87171]" />
            <span className="h-2 w-2 bg-[var(--accent-brand)]" />
            <span className="h-2 w-2 bg-[var(--success)]" />
            <span className="ml-2 text-muted-foreground">
              bot #{id} — {logs.length} lines
            </span>
          </div>
          <ul aria-live="polite" aria-label="Bot log">
            {logs.map((log) => (
              <li
                key={log.id}
                className="grid gap-1 border-b border-border px-4 py-3 last:border-0 sm:grid-cols-[4.5rem_1fr_auto] sm:items-baseline sm:gap-4"
              >
                <span className={levelClass(log.level)}>{log.level}</span>
                <span className="text-foreground">{log.message}</span>
                <span className="text-muted-foreground">
                  {new Date(log.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
            {logsQuery.isPending ? (
              <li className="px-4 py-10 text-center text-muted-foreground">Loading logs.</li>
            ) : null}
            {!logsQuery.isPending && logs.length === 0 ? (
              <li className="px-4 py-10 text-center text-muted-foreground">No lines yet.</li>
            ) : null}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
