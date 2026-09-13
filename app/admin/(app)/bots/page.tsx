"use client";

import { useState } from "react";
import { toast } from "sonner";
import { ApiError } from "@/lib/api";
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
import { useCreateBot, useSetBotStatus } from "@/services/admin/mutations";
import { useAdminBots, useAdminUsers } from "@/services/admin/queries";
import type { BotStatusAction } from "@/services/admin/types";

function statusClass(status: string) {
  if (status === "running") return "text-[var(--success)]";
  if (status === "disabled") return "text-[#f87171]";
  return "text-muted-foreground";
}

function errorMessage(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}

export default function AdminBotsPage() {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [ownerId, setOwnerId] = useState("");
  const [guildId, setGuildId] = useState("");
  const [channelId, setChannelId] = useState("");
  const [discordToken, setDiscordToken] = useState("");

  const botsQuery = useAdminBots({ q: query.trim() || undefined });
  const usersQuery = useAdminUsers();
  const createBot = useCreateBot();
  const setStatus = useSetBotStatus();
  const bots = botsQuery.data?.bots ?? [];
  const owners = (usersQuery.data?.users ?? []).filter((user) => !user.disabled);
  const selectedOwner = ownerId || owners[0]?.id || "";

  function changeStatus(id: number, action: BotStatusAction) {
    setStatus.mutate(
      { id, action },
      {
        onSuccess: (result) => toast.success(`Bot #${id} marked ${result.bot.status}`),
        onError: (error) => toast.error(errorMessage(error, "Could not update bot")),
      },
    );
  }

  function submitBot() {
    if (!selectedOwner || !channelId.trim() || !discordToken.trim()) {
      toast.error("Owner, channel id, and Discord token are required");
      return;
    }

    createBot.mutate(
      {
        userId: selectedOwner,
        discordToken: discordToken.trim(),
        channelId: channelId.trim(),
        ...(guildId.trim() ? { guildId: guildId.trim() } : {}),
      },
      {
        onSuccess: (result) => {
          setGuildId("");
          setChannelId("");
          setDiscordToken("");
          setOpen(false);
          toast.success(`Bot #${result.bot.id} created`);
        },
        onError: (error) => toast.error(errorMessage(error, "Could not create bot")),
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
            Create a client, then start, stop, or disable it. Connections stay
            open until you take them down.
          </p>
        </div>
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search owner, id, guild"
            className="sm:w-64"
            aria-label="Search bots"
          />
          <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
              <Button>New bot</Button>
            </SheetTrigger>
            <SheetContent className="rounded-none border-border bg-[var(--surface)] sm:max-w-md">
              <SheetHeader>
                <SheetTitle className="font-display text-2xl">CREATE BOT</SheetTitle>
                <SheetDescription>
                  Writes a stopped bot for the selected owner.
                </SheetDescription>
              </SheetHeader>
              <div className="grid gap-4 px-4">
                <div className="space-y-2">
                  <Label htmlFor="owner" className="text-xs tracking-wider uppercase">
                    Owner
                  </Label>
                  <Select value={selectedOwner} onValueChange={setOwnerId}>
                    <SelectTrigger id="owner" className="w-full rounded-none">
                      <SelectValue placeholder="Select owner" />
                    </SelectTrigger>
                    <SelectContent>
                      {owners.map((user) => (
                        <SelectItem key={user.id} value={user.id}>
                          {user.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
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
                <div className="space-y-2">
                  <Label htmlFor="guildId" className="text-xs tracking-wider uppercase">
                    Guild ID
                  </Label>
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
        <div className="hidden grid-cols-[4rem_1.2fr_1fr_7rem_11rem] gap-4 border-b border-border px-5 py-3 text-[10px] tracking-wider text-muted-foreground uppercase lg:grid">
          <span>ID</span>
          <span>Owner</span>
          <span>Guild</span>
          <span>Status</span>
          <span className="text-right">Control</span>
        </div>
        {bots.map((bot) => (
          <div
            key={bot.id}
            className="grid gap-3 border-b border-border px-5 py-4 last:border-0 lg:grid-cols-[4rem_1.2fr_1fr_7rem_11rem] lg:items-center"
          >
            <p className="font-mono text-sm text-[var(--accent-brand)]">#{bot.id}</p>
            <div>
              <p>{bot.owner}</p>
              <p className="font-mono text-[11px] text-muted-foreground lg:hidden">
                {bot.guildId || "—"}
              </p>
            </div>
            <p className="hidden font-mono text-xs text-muted-foreground lg:block">
              {bot.guildId || "—"}
            </p>
            <p className={`text-xs tracking-wider uppercase ${statusClass(bot.status)}`}>
              {bot.status}
            </p>
            <div className="flex gap-4 lg:justify-end">
              <button
                type="button"
                className="text-xs tracking-wider uppercase hover:text-[var(--accent-brand)] disabled:opacity-30"
                disabled={
                  setStatus.isPending || bot.status === "running" || bot.status === "disabled"
                }
                onClick={() => changeStatus(bot.id, "start")}
              >
                Start
              </button>
              <button
                type="button"
                className="text-xs tracking-wider uppercase hover:text-[var(--accent-brand)] disabled:opacity-30"
                disabled={setStatus.isPending || bot.status !== "running"}
                onClick={() => changeStatus(bot.id, "stop")}
              >
                Stop
              </button>
              <button
                type="button"
                className="text-xs tracking-wider uppercase hover:text-[#f87171] disabled:opacity-30"
                disabled={setStatus.isPending || bot.status === "disabled"}
                onClick={() => changeStatus(bot.id, "disable")}
              >
                Disable
              </button>
            </div>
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
