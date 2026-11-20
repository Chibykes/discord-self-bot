"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ApiError } from "@/lib/api";
import { toastBotAction } from "@/lib/bot-action-toast";
import { UserCombobox } from "@/components/admin/user-combobox";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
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
import { Hashtag, People } from "iconsax-react";
import { BotControls, statusClass } from "@/components/admin/bot-controls";
import { BotExtraToolIcons } from "@/lib/extra-tool-icons";
import { TargetSpaceFields, type TargetSpace } from "@/components/bots/target-space";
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
import { useCreateBot, useSetBotStatus } from "@/services/admin/mutations";
import { useAdminBots } from "@/services/admin/queries";
import type { BotStatusAction } from "@/services/admin/types";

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

export default function AdminBotsPage() {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [ownerId, setOwnerId] = useState("system");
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
  const [expiresAt, setExpiresAt] = useState("");

  const botsQuery = useAdminBots({ q: query.trim() || undefined });
  const createBot = useCreateBot();
  const setStatus = useSetBotStatus();
  const bots = botsQuery.data?.bots ?? [];

  function changeStatus(id: number, action: BotStatusAction | "pause") {
    if (action === "pause") return;
    setStatus.mutate(
      { id, action },
      {
        onSuccess: (result) =>
          toastBotAction(id, action, result.queued, result.bot.status),
        onError: (error) => toast.error(errorMessage(error, "Could not update bot")),
      },
    );
  }

  function submitBot() {
    if (!discordToken.trim() || !notificationMethod || !expiresAt) {
      toast.error("Discord token, notify method, and expiry are required");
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

    const expiry = new Date(expiresAt);
    if (Number.isNaN(expiry.getTime())) {
      toast.error("Expiry date is invalid");
      return;
    }

    createBot.mutate(
      {
        ...(ownerId && ownerId !== "system" ? { userId: ownerId } : {}),
        discordToken: discordToken.trim(),
        notificationMethod,
        expiresAt: expiry.toISOString(),
        ...(space === "channel"
          ? { channelId: channelId.trim() }
          : space === "server"
            ? { guildId: guildId.trim() }
            : {}),
        ...telegramPayload(notificationMethod, telegramBotToken, telegramChatId),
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
          setExpiresAt("");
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
      },
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs tracking-[0.2em] text-[var(--accent-brand)] uppercase">
            {"// registry"}
          </p>
          <h2 className="font-display mt-3 text-4xl leading-none">BOTS</h2>
          <p className="mt-3 max-w-md text-sm text-muted-foreground">
            Create a client, then start, stop, restart, or disable it. Discord
            connect and disconnect finish in the background — page stays usable.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search owner, discord, id, guild, notes"
            className="sm:w-64"
            aria-label="Search bots"
          />
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button>New bot</Button>
            </SheetTrigger>
            <SheetContent className="overflow-y-auto rounded-none border-border bg-[var(--surface)] sm:max-w-md">
              <SheetHeader>
                <SheetTitle className="font-display text-2xl">CREATE BOT</SheetTitle>
                <SheetDescription>
                  Owner is optional. Blank uses the system user.
                </SheetDescription>
              </SheetHeader>
              <div className="grid gap-4 px-4">
                <div className="space-y-2">
                  <Label htmlFor="owner" className="text-xs tracking-wider uppercase">
                    Owner
                  </Label>
                  <UserCombobox
                    id="owner"
                    value={ownerId}
                    onValueChange={setOwnerId}
                    allowSystem
                    excludeDisabled
                    placeholder="System (default)"
                  />
                </div>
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
                <TargetSpaceFields
                  space={space}
                  onSpaceChange={setSpace}
                  guildId={guildId}
                  onGuildIdChange={setGuildId}
                  channelId={channelId}
                  onChannelIdChange={setChannelId}
                />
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
                <NotesField value={notes} onChange={setNotes} />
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

      {botsQuery.isError ? (
        <p className="text-sm text-[#f87171]">
          {errorMessage(botsQuery.error, "Could not load bots.")}
        </p>
      ) : null}

      <div className="border border-border bg-[var(--surface)]">
        <div className="hidden grid-cols-[4rem_1fr_1.2fr_1fr_5rem_7rem_7rem] gap-4 border-b border-border px-5 py-3 text-[10px] tracking-wider text-muted-foreground uppercase lg:grid">
          <span>ID</span>
          <span>Owner</span>
          <span>Discord</span>
          <span>Guild / channel</span>
          <span>Tools</span>
          <span>Status</span>
          <span className="text-right">Control</span>
        </div>
        {bots.map((bot) => (
          <div
            key={bot.id}
            className="grid gap-3 border-b border-border px-5 py-4 last:border-0 lg:grid-cols-[4rem_1fr_1.2fr_1fr_5rem_7rem_7rem] lg:items-center"
          >
            <p className="font-mono text-sm text-[var(--accent-brand)]">#{bot.id}</p>
            <div>
              <p>{bot.owner}</p>
              <p className="text-[11px] text-muted-foreground lg:hidden">
                {bot.discordDisplayName || bot.discordUsername || "Not connected"}
              </p>
              <BotNotesLine notes={bot.notes} className="mt-0.5" />
              <div className="mt-1 lg:hidden">
                <BotExtraToolIcons tools={bot.extraTools} size={14} />
              </div>
            </div>
            <div className="hidden lg:block">
              <p>{bot.discordDisplayName || bot.discordUsername || "—"}</p>
              <p className="font-mono text-[11px] text-muted-foreground">
                {bot.discordUsername ? `@${bot.discordUsername}` : "Not connected"}
              </p>
            </div>
            <p className="hidden items-center gap-1.5 font-mono text-xs text-muted-foreground lg:flex">
              {bot.guildId ? (
                <People size={14} color="currentColor" aria-label="Guild" />
              ) : bot.channelId ? (
                <Hashtag size={14} color="currentColor" aria-label="Channel" />
              ) : null}
              <span>{bot.guildId || bot.channelId || "—"}</span>
            </p>
            <div className="hidden lg:block">
              <BotExtraToolIcons tools={bot.extraTools} size={16} />
            </div>
            <p className={`text-xs tracking-wider uppercase ${statusClass(bot.status)}`}>
              {bot.status}
            </p>
            <BotControls
              id={bot.id}
              status={bot.status}
              pending={setStatus.isPending && setStatus.variables?.id === bot.id}
              onAction={changeStatus}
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
            No bots match that search.
          </p>
        ) : null}
      </div>
    </div>
  );
}
