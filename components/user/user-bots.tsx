"use client";

import { BotControls, statusClass } from "@/components/admin/bot-controls";
import { BotExtraToolIcons } from "@/lib/extra-tool-icons";
import {
  TargetSpaceFields,
  type TargetSpace,
} from "@/components/bots/target-space";
import {
  TelegramFields,
  telegramMissing,
  telegramPayload,
} from "@/components/bots/telegram-fields";
import { BotNotesLine, NotesField, notesPayload } from "@/components/bots/notes-field";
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
  SheetTrigger,
} from "@/components/ui/sheet";
import { ApiError } from "@/lib/api";
import { toastBotAction } from "@/lib/bot-action-toast";
import { formatCredits, toStoredCredits } from "@/lib/credits";
import type { UserBotAction } from "@/services/me";
import { useCreateMyBot, useSetMyBotStatus } from "@/services/me/mutations";
import { useMe, useMyBilling, useMyBots } from "@/services/me/queries";
import { Element3, Hashtag, People, RowVertical } from "iconsax-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { toast } from "sonner";

const PERIODS = [1, 2, 3] as const;
const VIEW_KEY = "user-bots-view";
const DEFAULT_PERIOD_COST = toStoredCredits(10_000);

type BotView = "table" | "cards";

function errorMessage(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}

export function UserBots() {
  const [query, setQuery] = useState("");
  const [view, setView] = useState<BotView>("table");
  const [open, setOpen] = useState(false);
  const [space, setSpace] = useState<TargetSpace>("create");
  const [guildId, setGuildId] = useState("");
  const [channelId, setChannelId] = useState("");
  const [discordToken, setDiscordToken] = useState("");
  const [notificationMethod, setNotificationMethod] = useState("discord");
  const [telegramBotToken, setTelegramBotToken] = useState("");
  const [telegramChatId, setTelegramChatId] = useState("");
  const [notes, setNotes] = useState("");
  const [joinMessageTemplate, setJoinMessageTemplate] =
    useState<JoinMessageTemplate>("standard");
  const [periods, setPeriods] = useState<(typeof PERIODS)[number]>(1);

  const me = useMe();
  const billing = useMyBilling();
  const locked = me.data?.user.disabled === true;
  const botsQuery = useMyBots({ q: query.trim() || undefined });
  const createBot = useCreateMyBot();
  const setStatus = useSetMyBotStatus();
  const balance = billing.data?.balance ?? me.data?.user.creditBalance ?? 0;
  const creditsPerPeriod =
    billing.data?.botPrice.creditsPerPeriod ?? DEFAULT_PERIOD_COST;
  const periodDays = billing.data?.botPrice.periodDays ?? 30;
  const totalCost = periods * creditsPerPeriod;
  const canAfford = balance >= totalCost;
  useEffect(() => {
    const stored = window.localStorage.getItem(VIEW_KEY);
    // Saved layout is only available after mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect -- hydrate view from localStorage
    if (stored === "table" || stored === "cards") setView(stored);
  }, []);

  function switchView(next: BotView) {
    setView(next);
    window.localStorage.setItem(VIEW_KEY, next);
  }

  const bots = botsQuery.data?.bots ?? [];
  const running = bots.filter((bot) => bot.status === "running").length;

  function changeStatus(id: number, action: UserBotAction) {
    setStatus.mutate(
      { id, action },
      {
        onSuccess: (result) =>
          toastBotAction(id, action, result.queued, result.bot.status),
        onError: (error) =>
          toast.error(errorMessage(error, "Could not update bot")),
      }
    );
  }

  function submitBot() {
    if (!discordToken.trim() || !notificationMethod) {
      toast.error("Discord token and notify method are required");
      return;
    }
    if (space === "server" && !guildId.trim()) {
      toast.error("Guild id is required");
      return;
    }
    if (space === "channel" && !channelId.trim()) {
      toast.error("Channel id is required");
      return;
    }
    if (telegramMissing(notificationMethod, telegramBotToken, telegramChatId)) {
      toast.error("Telegram bot token and chat id are required");
      return;
    }
    if (!canAfford) {
      toast.error("Insufficient credits — fund your wallet first");
      return;
    }

    createBot.mutate(
      {
        discordToken: discordToken.trim(),
        notificationMethod,
        periods,
        ...(space === "channel"
          ? { channelId: channelId.trim() }
          : space === "server"
            ? { guildId: guildId.trim() }
            : {}),
        ...telegramPayload(
          notificationMethod,
          telegramBotToken,
          telegramChatId
        ),
        ...notesPayload(notes),
        ...joinMessageTemplatePayload(joinMessageTemplate),
      },
      {
        onSuccess: (result) => {
          setSpace("create");
          setGuildId("");
          setChannelId("");
          setDiscordToken("");
          setNotificationMethod("discord");
          setTelegramBotToken("");
          setTelegramChatId("");
          setNotes("");
          setJoinMessageTemplate("standard");
          setPeriods(1);
          setOpen(false);
          toast.success(
            result.queued
              ? `Bot #${result.bot.id} created — Discord start runs in background`
              : `Bot #${result.bot.id} created`,
          );
        },
        onError: (error) => {
          setOpen(false);
          toast.error(errorMessage(error, "Could not create bot"));
        },
      }
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs tracking-[0.2em] text-[var(--accent-brand)] uppercase">
            {"// your account"}
          </p>
          <h1 className="font-display mt-3 text-4xl leading-none">BOTS</h1>
          <p className="mt-3 max-w-md text-sm text-muted-foreground">
            {bots.length} clients. {running} on the wire. Start, stop, and
            restart queue in the background. Disable stays with the operator.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search discord, id, guild, notes"
            className="sm:w-64"
            aria-label="Search bots"
          />
          <div
            className="flex border border-border"
            role="group"
            aria-label="Bot layout"
          >
            <button
              type="button"
              aria-pressed={view === "table"}
              aria-label="Table view"
              title="Table"
              onClick={() => switchView("table")}
              className={`inline-flex size-10 items-center justify-center ${
                view === "table"
                  ? "bg-[var(--accent-brand)] text-white"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <RowVertical size={16} color="currentColor" aria-hidden />
            </button>
            <button
              type="button"
              aria-pressed={view === "cards"}
              aria-label="Card view"
              title="Cards"
              onClick={() => switchView("cards")}
              className={`inline-flex size-10 items-center justify-center ${
                view === "cards"
                  ? "bg-[var(--accent-brand)] text-white"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Element3 size={16} color="currentColor" aria-hidden />
            </button>
          </div>
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button disabled={locked}>New bot</Button>
            </SheetTrigger>
            <SheetContent className="overflow-y-auto rounded-none border-border bg-[var(--surface)] sm:max-w-md">
              <SheetHeader>
                <SheetTitle className="font-display text-2xl">
                  CREATE BOT
                </SheetTitle>
                <SheetDescription>
                  Paste your Discord token and pick duration. Default alert space
                  creates a private Discord server from your display name.
                </SheetDescription>
              </SheetHeader>
              <div className="grid gap-4 px-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-3">
                    <Label
                      htmlFor="discordToken"
                      className="text-xs tracking-wider uppercase"
                    >
                      Discord token
                    </Label>
                    <a
                      href="https://www.forwardmsg.com/docs/how_to_obtain_discord_client"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[10px] tracking-wider text-muted-foreground uppercase underline-offset-2 hover:text-[var(--accent-brand)] hover:underline"
                    >
                      How to get token
                    </a>
                  </div>
                  <Input
                    id="discordToken"
                    type="password"
                    value={discordToken}
                    onChange={(e) => setDiscordToken(e.target.value)}
                    className="font-mono"
                    autoComplete="off"
                  />
                </div>
                <TargetSpaceFields
                  space={space}
                  onSpaceChange={setSpace}
                  guildId={guildId}
                  onGuildIdChange={setGuildId}
                  channelId={channelId}
                  onChannelIdChange={setChannelId}
                />
                <div className="space-y-2">
                  <Label
                    htmlFor="method"
                    className="text-xs tracking-wider uppercase"
                  >
                    Notify via
                  </Label>
                  <Select
                    value={notificationMethod}
                    onValueChange={setNotificationMethod}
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
                  method={notificationMethod}
                  token={telegramBotToken}
                  onTokenChange={setTelegramBotToken}
                  chatId={telegramChatId}
                  onChatIdChange={setTelegramChatId}
                />
                <JoinMessageTemplateField
                  value={joinMessageTemplate}
                  onChange={setJoinMessageTemplate}
                />
                <div className="space-y-2">
                  <Label className="text-xs tracking-wider uppercase">
                    Duration
                  </Label>
                  <div className="flex gap-2">
                    {PERIODS.map((value) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setPeriods(value)}
                        className={`border px-2 py-1 text-[10px] tracking-wider uppercase ${
                          periods === value
                            ? "border-[var(--accent-brand)] text-[var(--accent-brand)]"
                            : "border-border hover:text-[var(--accent-brand)]"
                        }`}
                      >
                        {value * periodDays} days
                      </button>
                    ))}
                  </div>
                  <div
                    className={`mt-3 space-y-3 border px-4 py-3 ${
                      canAfford
                        ? "border-[var(--accent-brand)]/40 bg-[var(--accent-brand)]/5"
                        : "border-[#f87171]/50 bg-[#f87171]/5"
                    }`}
                  >
                    <p className="text-[10px] tracking-[0.2em] text-muted-foreground uppercase">
                      {canAfford
                        ? "You will be charged"
                        : "Cannot create — short on credits"}
                    </p>
                    <div className="flex items-end justify-between gap-3">
                      <div>
                        <p className="font-display text-3xl leading-none tracking-tight text-foreground">
                          {formatCredits(totalCost)}
                        </p>
                        <p className="mt-1 text-xs tracking-wider text-muted-foreground uppercase">
                          Credits · {periods * periodDays} days
                        </p>
                      </div>
                      <div className="text-right text-xs text-muted-foreground">
                        <p>Your balance</p>
                        <p
                          className={`font-mono text-sm tabular-nums ${
                            canAfford ? "text-foreground" : "text-[#f87171]"
                          }`}
                        >
                          {formatCredits(balance)}
                        </p>
                      </div>
                    </div>
                    {canAfford ? (
                      <p className="text-xs text-muted-foreground">
                        After create you keep{" "}
                        <span className="font-mono text-foreground">
                          {formatCredits(balance - totalCost)}
                        </span>{" "}
                        Credits. No refund if Discord bans the account.
                      </p>
                    ) : (
                      <p className="text-xs text-[#f87171]">
                        Need{" "}
                        <span className="font-mono font-semibold">
                          {formatCredits(totalCost - balance)}
                        </span>{" "}
                        more.{" "}
                        <Link
                          href="/dashboard/account"
                          className="underline underline-offset-2 hover:text-foreground"
                        >
                          Fund wallet
                        </Link>
                      </p>
                    )}
                  </div>
                </div>
                <NotesField value={notes} onChange={setNotes} />
              </div>
              <SheetFooter>
                <Button
                  onClick={submitBot}
                  disabled={createBot.isPending || !canAfford}
                >
                  Create bot
                </Button>
              </SheetFooter>
            </SheetContent>
          </Sheet>
        </div>
      </div>

      {locked ? (
        <p className="text-sm text-[#f87171]">
          Account disabled. Create, pause, and stop are blocked.
        </p>
      ) : null}

      {botsQuery.isError ? (
        <p className="text-sm text-[#f87171]">
          {errorMessage(botsQuery.error, "Could not load bots.")}
        </p>
      ) : null}

      {botsQuery.isPending ? (
        <p className="border border-border bg-[var(--surface)] px-5 py-10 text-center text-sm text-muted-foreground">
          Loading bots.
        </p>
      ) : null}
      {!botsQuery.isPending && bots.length === 0 ? (
        <p className="border border-border bg-[var(--surface)] px-5 py-10 text-center text-sm text-muted-foreground">
          No bots yet.
        </p>
      ) : null}

      {!botsQuery.isPending && bots.length > 0 && view === "table" ? (
        <div className="border border-border bg-[var(--surface)]">
          <div className="hidden grid-cols-[4rem_1.2fr_1fr_5rem_7rem_8rem] gap-4 border-b border-border px-5 py-3 text-[10px] tracking-wider text-muted-foreground uppercase lg:grid">
            <span>ID</span>
            <span>Discord</span>
            <span>Guild / channel</span>
            <span>Tools</span>
            <span>Status</span>
            <span className="text-right">Control</span>
          </div>
          {bots.map((bot) => (
            <div
              key={bot.id}
              className="grid gap-3 border-b border-border px-5 py-4 last:border-0 lg:grid-cols-[4rem_1.2fr_1fr_5rem_7rem_8rem] lg:items-center"
            >
              <p className="font-mono text-sm text-[var(--accent-brand)]">
                #{bot.id}
              </p>
              <div>
                <p>
                  {bot.discordDisplayName ||
                    bot.discordUsername ||
                    "Not connected"}
                </p>
                <p className="font-mono text-[11px] text-muted-foreground">
                  {bot.discordUsername
                    ? `@${bot.discordUsername}`
                    : "Waiting for login"}
                </p>
                <BotNotesLine notes={bot.notes} className="mt-0.5" />
                <div className="mt-1 lg:hidden">
                  <BotExtraToolIcons tools={bot.extraTools} size={14} />
                </div>
              </div>
              <p className="flex items-center gap-1.5 font-mono text-xs text-muted-foreground">
                {bot.guildId ? (
                  <People size={14} color="currentColor" aria-label="Guild" />
                ) : bot.channelId ? (
                  <Hashtag
                    size={14}
                    color="currentColor"
                    aria-label="Channel"
                  />
                ) : null}
                <span>{bot.guildId || bot.channelId || "—"}</span>
              </p>
              <div className="hidden lg:block">
                <BotExtraToolIcons tools={bot.extraTools} size={16} />
              </div>
              <p
                className={`text-xs tracking-wider uppercase ${statusClass(
                  bot.status
                )}`}
              >
                {bot.status}
              </p>
              <BotControls
                id={bot.id}
                status={bot.status}
                scope="user"
                manageHref={`/dashboard/bots/${bot.id}`}
                pending={
                  locked ||
                  (setStatus.isPending && setStatus.variables?.id === bot.id)
                }
                onAction={(id, action) =>
                  changeStatus(id, action as UserBotAction)
                }
              />
            </div>
          ))}
        </div>
      ) : null}

      {!botsQuery.isPending && bots.length > 0 && view === "cards" ? (
        <div className="grid gap-4 md:grid-cols-2">
          {bots.map((bot) => (
            <article
              key={bot.id}
              className="flex border border-border bg-[var(--surface)]"
            >
              <img
                src="/images/bot.png"
                alt=""
                className="h-44 w-40 shrink-0 object-contain p-2"
              />
              <div className="flex min-w-0 flex-1 flex-col justify-between gap-4 p-4">
                <div className="min-w-0">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-mono text-xs text-[var(--accent-brand)]">
                      #{bot.id}
                    </p>
                    <p
                      className={`text-[10px] tracking-wider uppercase ${statusClass(
                        bot.status
                      )}`}
                    >
                      {bot.status}
                    </p>
                  </div>
                  <h2 className="mt-2 truncate text-lg leading-tight">
                    {bot.discordDisplayName ||
                      bot.discordUsername ||
                      "Not connected"}
                  </h2>
                  <p className="truncate font-mono text-[11px] text-muted-foreground">
                    {bot.discordUsername
                      ? `@${bot.discordUsername}`
                      : "Waiting for login"}
                  </p>
                  <p className="mt-3 flex items-center gap-1.5 font-mono text-xs text-muted-foreground">
                    {bot.guildId ? (
                      <People
                        size={14}
                        color="currentColor"
                        aria-label="Guild"
                      />
                    ) : bot.channelId ? (
                      <Hashtag
                        size={14}
                        color="currentColor"
                        aria-label="Channel"
                      />
                    ) : null}
                    <span className="truncate">
                      {bot.guildId || bot.channelId || "—"}
                    </span>
                  </p>
                  <BotNotesLine notes={bot.notes} className="mt-2" />
                  <BotExtraToolIcons
                    tools={bot.extraTools}
                    size={16}
                    className="mt-2"
                  />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <BotControls
                    id={bot.id}
                    status={bot.status}
                    scope="user"
                    showManage={false}
                    pending={
                      locked ||
                      (setStatus.isPending &&
                        setStatus.variables?.id === bot.id)
                    }
                    onAction={(id, action) =>
                      changeStatus(id, action as UserBotAction)
                    }
                  />
                  <Link
                    href={`/dashboard/bots/${bot.id}`}
                    className="text-xs tracking-wider uppercase hover:text-[var(--accent-brand)]"
                  >
                    View
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : null}
    </div>
  );
}
