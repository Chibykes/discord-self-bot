"use client";

import { useState } from "react";
import { Hashtag, People } from "iconsax-react";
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
  SheetTrigger,
} from "@/components/ui/sheet";
import { useCreateMyBot, useSetMyBotStatus } from "@/services/me/mutations";
import { useMe, useMyBots } from "@/services/me/queries";
import type { UserBotAction } from "@/services/me";

const EXPIRY_PRESETS = [30, 60, 90] as const;

function expiryInDays(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}

export function UserBots() {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [guildId, setGuildId] = useState("");
  const [channelId, setChannelId] = useState("");
  const [discordToken, setDiscordToken] = useState("");
  const [notificationMethod, setNotificationMethod] = useState("discord");
  const [telegramBotToken, setTelegramBotToken] = useState("");
  const [telegramChatId, setTelegramChatId] = useState("");
  const [expiresAt, setExpiresAt] = useState("");

  const me = useMe();
  const locked = me.data?.user.disabled === true;
  const botsQuery = useMyBots({ q: query.trim() || undefined });
  const createBot = useCreateMyBot();
  const setStatus = useSetMyBotStatus();
  const bots = botsQuery.data?.bots ?? [];
  const running = bots.filter((bot) => bot.status === "running").length;

  function changeStatus(id: number, action: UserBotAction) {
    setStatus.mutate(
      { id, action },
      {
        onSuccess: (result) =>
          toast.success(
            action === "pause"
              ? `Bot #${id} paused`
              : `Bot #${id} marked ${result.bot.status}`,
          ),
        onError: (error) => toast.error(errorMessage(error, "Could not update bot")),
      },
    );
  }

  function submitBot() {
    if (!discordToken.trim() || !notificationMethod || !expiresAt) {
      toast.error("Discord token, notify method, and expiry are required");
      return;
    }
    if (!guildId.trim() && !channelId.trim()) {
      toast.error("Guild id or channel id is required");
      return;
    }
    const expiry = new Date(expiresAt);
    if (Number.isNaN(expiry.getTime())) {
      toast.error("Expiry date is invalid");
      return;
    }

    createBot.mutate(
      {
        discordToken: discordToken.trim(),
        notificationMethod,
        expiresAt: expiry.toISOString(),
        ...(channelId.trim() ? { channelId: channelId.trim() } : {}),
        ...(guildId.trim() ? { guildId: guildId.trim() } : {}),
        ...(telegramBotToken.trim()
          ? { telegramBotToken: telegramBotToken.trim() }
          : {}),
        ...(telegramChatId.trim() ? { telegramChatId: telegramChatId.trim() } : {}),
      },
      {
        onSuccess: (result) => {
          setGuildId("");
          setChannelId("");
          setDiscordToken("");
          setNotificationMethod("discord");
          setTelegramBotToken("");
          setTelegramChatId("");
          setExpiresAt("");
          setOpen(false);
          toast.success(`Bot #${result.bot.id} created and started`);
        },
        onError: (error) => {
          setOpen(false);
          toast.error(errorMessage(error, "Could not create bot"));
        },
      },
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
            {bots.length} clients. {running} on the wire. Pause or stop yours.
            Disable stays with the operator.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search discord, id, guild"
            className="sm:w-64"
            aria-label="Search bots"
          />
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button disabled={locked}>New bot</Button>
            </SheetTrigger>
            <SheetContent className="overflow-y-auto rounded-none border-border bg-[var(--surface)] sm:max-w-md">
              <SheetHeader>
                <SheetTitle className="font-display text-2xl">CREATE BOT</SheetTitle>
                <SheetDescription>
                  This client is attached to your account and starts on create.
                </SheetDescription>
              </SheetHeader>
              <div className="grid gap-4 px-4">
                <div className="space-y-2">
                  <Label htmlFor="discordToken" className="text-xs tracking-wider uppercase">
                    Discord token
                  </Label>
                  <Input
                    id="discordToken"
                    type="password"
                    value={discordToken}
                    onChange={(e) => setDiscordToken(e.target.value)}
                    className="font-mono"
                    autoComplete="off"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="guildId" className="text-xs tracking-wider uppercase">
                    Guild ID
                  </Label>
                  <p className="text-[10px] text-muted-foreground">
                    Guild or channel. One is required.
                  </p>
                  <Input
                    id="guildId"
                    value={guildId}
                    onChange={(e) => setGuildId(e.target.value)}
                    className="font-mono"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="channelId" className="text-xs tracking-wider uppercase">
                    Channel ID
                  </Label>
                  <Input
                    id="channelId"
                    value={channelId}
                    onChange={(e) => setChannelId(e.target.value)}
                    className="font-mono"
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="method" className="text-xs tracking-wider uppercase">
                    Notify via
                  </Label>
                  <Select value={notificationMethod} onValueChange={setNotificationMethod}>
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
                    value={telegramBotToken}
                    onChange={(e) => setTelegramBotToken(e.target.value)}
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
                    value={telegramChatId}
                    onChange={(e) => setTelegramChatId(e.target.value)}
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
                        onClick={() => setExpiresAt(expiryInDays(days))}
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
                    value={expiresAt}
                    onChange={(e) => setExpiresAt(e.target.value)}
                  />
                </div>
              </div>
              <SheetFooter>
                <Button onClick={submitBot} disabled={createBot.isPending}>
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

      <div className="border border-border bg-[var(--surface)]">
        <div className="hidden grid-cols-[4rem_1.2fr_1fr_7rem_8rem] gap-4 border-b border-border px-5 py-3 text-[10px] tracking-wider text-muted-foreground uppercase lg:grid">
          <span>ID</span>
          <span>Discord</span>
          <span>Guild / channel</span>
          <span>Status</span>
          <span className="text-right">Control</span>
        </div>
        {bots.map((bot) => (
          <div
            key={bot.id}
            className="grid gap-3 border-b border-border px-5 py-4 last:border-0 lg:grid-cols-[4rem_1.2fr_1fr_7rem_8rem] lg:items-center"
          >
            <p className="font-mono text-sm text-[var(--accent-brand)]">#{bot.id}</p>
            <div>
              <p>{bot.discordDisplayName || bot.discordUsername || "Not connected"}</p>
              <p className="font-mono text-[11px] text-muted-foreground">
                {bot.discordUsername ? `@${bot.discordUsername}` : "Waiting for login"}
              </p>
            </div>
            <p className="flex items-center gap-1.5 font-mono text-xs text-muted-foreground">
              {bot.guildId ? (
                <People size={14} color="currentColor" aria-label="Guild" />
              ) : bot.channelId ? (
                <Hashtag size={14} color="currentColor" aria-label="Channel" />
              ) : null}
              <span>{bot.guildId || bot.channelId || "—"}</span>
            </p>
            <p className={`text-xs tracking-wider uppercase ${statusClass(bot.status)}`}>
              {bot.status}
            </p>
            <BotControls
              id={bot.id}
              status={bot.status}
              scope="user"
              manageHref={`/dashboard/bots/${bot.id}`}
              pending={locked || (setStatus.isPending && setStatus.variables?.id === bot.id)}
              onAction={(id, action) => changeStatus(id, action as UserBotAction)}
            />
          </div>
        ))}
        {botsQuery.isPending ? (
          <p className="px-5 py-10 text-center text-sm text-muted-foreground">
            Loading bots.
          </p>
        ) : null}
        {!botsQuery.isPending && bots.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-muted-foreground">
            No bots yet.
          </p>
        ) : null}
      </div>
    </div>
  );
}
