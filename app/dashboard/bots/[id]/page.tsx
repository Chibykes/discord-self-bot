"use client";

import { useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft2 } from "iconsax-react";
import { toast } from "sonner";
import { ApiError } from "@/lib/api";
import { toastBotAction } from "@/lib/bot-action-toast";
import { formatCredits, toStoredCredits } from "@/lib/credits";
import { BotControls, statusClass } from "@/components/admin/bot-controls";
import { BotExtraToolIcons } from "@/lib/extra-tool-icons";
import { TargetSpaceFields, targetSpaceFromIds } from "@/components/bots/target-space";
import {
  TelegramFields,
  telegramMissing,
  telegramPayload,
} from "@/components/bots/telegram-fields";
import { NotesField, notesPayload } from "@/components/bots/notes-field";
import {
  JoinMessageTemplateField,
  joinMessageTemplatePayload,
  type JoinMessageTemplate,
} from "@/components/bots/join-message-template-field";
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
import { useRenewMyBot, useSetMyBotStatus, useUpdateMyBot } from "@/services/me/mutations";
import { useMe, useMyBilling, useMyBot, useMyLogs } from "@/services/me/queries";
import type { UserBotAction } from "@/services/me";
import type { AdminBotDetail } from "@/services/admin/types";
import { Switch } from "@/components/ui/switch";

function errorMessage(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}

function formFromBot(bot: AdminBotDetail) {
  return {
    space: targetSpaceFromIds(bot.guildId, bot.channelId),
    guildId: bot.guildId ?? "",
    channelId: bot.channelId ?? "",
    discordToken: "",
    notificationMethod: bot.notificationMethod,
    joinMessageTemplate: (bot.joinMessageTemplate === "legacy"
      ? "legacy"
      : "standard") as JoinMessageTemplate,
    telegramBotToken: "",
    telegramChatId: bot.telegramChatId ?? "",
    notes: bot.notes ?? "",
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
  const renewBot = useRenewMyBot();
  const setStatus = useSetMyBotStatus();
  const billing = useMyBilling();
  const bot = botQuery.data?.bot;
  const logs = validId ? (logsQuery.data?.logs ?? []) : [];
  const [form, setForm] = useState<ReturnType<typeof formFromBot> | null>(null);
  const [editOpen, setEditOpen] = useState(false);
  const renewCost =
    billing.data?.botPrice.creditsPerPeriod ?? toStoredCredits(10_000);
  const balance = billing.data?.balance ?? me.data?.user.creditBalance ?? 0;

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
          toastBotAction(botId, action, result.queued, result.bot.status),
        onError: (error) => toast.error(errorMessage(error, "Could not update bot")),
      },
    );
  }

  function save() {
    if (!form || !bot) return;
    if (!form.notificationMethod) {
      toast.error("Notify method is required");
      return;
    }
    const guildId = form.space === "server" ? form.guildId.trim() : "";
    const channelId = form.space === "channel" ? form.channelId.trim() : "";
    if (form.space === "server" && !guildId) {
      toast.error("Guild id is required");
      return;
    }
    if (form.space === "channel" && !channelId) {
      toast.error("Channel id is required");
      return;
    }
    if (
      telegramMissing(form.notificationMethod, form.telegramBotToken, form.telegramChatId, {
        allowEmptyToken: bot.hasTelegramBotToken,
      })
    ) {
      toast.error("Telegram bot token and chat id are required");
      return;
    }

    updateBot.mutate(
      {
        id: bot.id,
        notificationMethod: form.notificationMethod,
        guildId,
        channelId,
        ...telegramPayload(form.notificationMethod, form.telegramBotToken, form.telegramChatId),
        ...notesPayload(form.notes),
        ...joinMessageTemplatePayload(form.joinMessageTemplate),
        ...(form.discordToken.trim() ? { discordToken: form.discordToken.trim() } : {}),
      },
      {
        onSuccess: (result) => {
          setEditOpen(false);
          toast.success(
            result.queued
              ? `Bot #${bot.id} saved — Discord reconnect runs in background`
              : `Bot #${bot.id} updated`,
          );
        },
        onError: (error) => toast.error(errorMessage(error, "Could not update bot")),
      },
    );
  }

  function toggleAutoRenew(checked: boolean) {
    if (!bot) return;
    updateBot.mutate(
      { id: bot.id, autoRenew: checked },
      {
        onSuccess: () =>
          toast.success(checked ? "Auto-renew on" : "Auto-renew off"),
        onError: (error) =>
          toast.error(errorMessage(error, "Could not update auto-renew")),
      },
    );
  }

  function renewNow() {
    if (!bot) return;
    renewBot.mutate(bot.id, {
      onSuccess: () => toast.success(`Bot #${bot.id} renewed`),
      onError: (error) => toast.error(errorMessage(error, "Renew failed")),
    });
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
                disabled={
                  locked ||
                  bot.status === "disabled" ||
                  bot.status === "expired" ||
                  bot.status === "queued"
                }
              >
                Edit
              </Button>
              <BotControls
                id={bot.id}
                status={bot.status}
                scope="user"
                showManage={false}
                pending={locked || setStatus.isPending || bot.status === "queued"}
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
                Join message
              </dt>
              <dd className="mt-1 text-sm tracking-wider uppercase">
                {bot.joinMessageTemplate}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] tracking-wider text-muted-foreground uppercase">
                Extra tools
              </dt>
              <dd className="mt-1">
                <BotExtraToolIcons tools={bot.extraTools} size={18} />
              </dd>
            </div>
            <div>
              <dt className="text-[10px] tracking-wider text-muted-foreground uppercase">
                Expires
              </dt>
              <dd className="mt-1 text-sm">
                {bot.expiresAt ? new Date(bot.expiresAt).toLocaleString() : "—"}
              </dd>
            </div>
            <div>
              <dt className="text-[10px] tracking-wider text-muted-foreground uppercase">
                Auto-renew
              </dt>
              <dd className="mt-2 flex items-center gap-3">
                <Switch
                  checked={bot.autoRenew}
                  disabled={
                    locked ||
                    bot.status === "disabled" ||
                    bot.status === "expired" ||
                    updateBot.isPending
                  }
                  onCheckedChange={toggleAutoRenew}
                />
                <span className="text-xs text-muted-foreground">
                  {bot.autoRenew ? "On" : "Off"}
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-[10px] tracking-wider text-muted-foreground uppercase">
                Renew now
              </dt>
              <dd className="mt-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={renewNow}
                  disabled={
                    locked ||
                    bot.status === "disabled" ||
                    renewBot.isPending ||
                    balance < renewCost
                  }
                >
                  Renew ({formatCredits(renewCost)} Credits)
                </Button>
              </dd>
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <dt className="text-[10px] tracking-wider text-muted-foreground uppercase">
                Notes
              </dt>
              <dd className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">
                {bot.notes?.trim() || "—"}
              </dd>
            </div>
            <div className="sm:col-span-2 lg:col-span-3">
              <dt className="text-[10px] tracking-wider text-muted-foreground uppercase">
                Discord token
              </dt>
              <dd className="mt-1 font-mono text-sm">
                {bot.hasDiscordToken ? bot.discordToken : "—"}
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
              <TargetSpaceFields
                space={form.space}
                onSpaceChange={(space) => setForm({ ...form, space })}
                guildId={form.guildId}
                onGuildIdChange={(guildId) => setForm({ ...form, guildId })}
                channelId={form.channelId}
                onChannelIdChange={(channelId) => setForm({ ...form, channelId })}
              />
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
              <TelegramFields
                method={form.notificationMethod}
                token={form.telegramBotToken}
                onTokenChange={(telegramBotToken) => setForm({ ...form, telegramBotToken })}
                chatId={form.telegramChatId}
                onChatIdChange={(telegramChatId) => setForm({ ...form, telegramChatId })}
                tokenRequired={!bot?.hasTelegramBotToken}
                tokenHint={bot?.telegramBotToken}
              />
              <JoinMessageTemplateField
                value={form.joinMessageTemplate}
                onChange={(joinMessageTemplate) =>
                  setForm({ ...form, joinMessageTemplate })
                }
              />
              <NotesField
                value={form.notes}
                onChange={(notes) => setForm({ ...form, notes })}
              />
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
