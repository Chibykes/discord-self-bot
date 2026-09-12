"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { initialBots, type BotStatus, type MockBot } from "@/lib/mocks/bots";
import { initialUsers } from "@/lib/mocks/users";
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

function statusClass(status: BotStatus) {
  if (status === "running") return "text-[var(--success)]";
  if (status === "disabled") return "text-[#f87171]";
  return "text-muted-foreground";
}

export default function AdminBotsPage() {
  const [bots, setBots] = useState<MockBot[]>(initialBots);
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [ownerId, setOwnerId] = useState(initialUsers[0]?.id ?? "");
  const [guildId, setGuildId] = useState("");
  const [channelId, setChannelId] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return bots;
    return bots.filter(
      (b) =>
        b.owner.toLowerCase().includes(q) ||
        String(b.id).includes(q) ||
        b.guildId.includes(q)
    );
  }, [bots, query]);

  function setStatus(id: number, status: BotStatus) {
    setBots((prev) =>
      prev.map((bot) => {
        if (bot.id !== id) return bot;
        toast.success(`Bot #${id} marked ${status}`);
        return { ...bot, status };
      })
    );
  }

  function createBot() {
    const owner = initialUsers.find((u) => u.id === ownerId);
    if (!owner || !guildId.trim() || !channelId.trim()) {
      toast.error("Owner, guild id, and channel id are required");
      return;
    }
    const nextId = Math.max(...bots.map((b) => b.id), 0) + 1;
    setBots((prev) => [
      {
        id: nextId,
        owner: owner.name,
        ownerId: owner.id,
        guildId: guildId.trim(),
        channelId: channelId.trim(),
        status: "stopped",
        notificationMethod: "discord",
        expiresAt: null,
        createdAt: new Date().toISOString(),
      },
      ...prev,
    ]);
    setGuildId("");
    setChannelId("");
    setOpen(false);
    toast.success(`Bot #${nextId} created`);
  }

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs tracking-[0.2em] text-[var(--accent-brand)] uppercase">
            // registry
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
                  Mock form. Token fields come with the API.
                </SheetDescription>
              </SheetHeader>
              <div className="grid gap-4 px-4">
                <div className="space-y-2">
                  <Label htmlFor="owner" className="text-xs tracking-wider uppercase">
                    Owner
                  </Label>
                  <Select value={ownerId} onValueChange={setOwnerId}>
                    <SelectTrigger id="owner" className="w-full rounded-none">
                      <SelectValue placeholder="Select owner" />
                    </SelectTrigger>
                    <SelectContent>
                      {initialUsers.map((user) => (
                        <SelectItem key={user.id} value={user.id}>
                          {user.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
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
                <Button onClick={createBot}>Create bot</Button>
              </SheetFooter>
            </SheetContent>
          </Sheet>
        </div>
      </div>

      <div className="border border-border bg-[var(--surface)]">
        <div className="hidden grid-cols-[4rem_1.2fr_1fr_7rem_11rem] gap-4 border-b border-border px-5 py-3 text-[10px] tracking-wider text-muted-foreground uppercase lg:grid">
          <span>ID</span>
          <span>Owner</span>
          <span>Guild</span>
          <span>Status</span>
          <span className="text-right">Control</span>
        </div>
        {filtered.map((bot) => (
          <div
            key={bot.id}
            className="grid gap-3 border-b border-border px-5 py-4 last:border-0 lg:grid-cols-[4rem_1.2fr_1fr_7rem_11rem] lg:items-center"
          >
            <p className="font-mono text-sm text-[var(--accent-brand)]">#{bot.id}</p>
            <div>
              <p>{bot.owner}</p>
              <p className="font-mono text-[11px] text-muted-foreground lg:hidden">
                {bot.guildId}
              </p>
            </div>
            <p className="hidden font-mono text-xs text-muted-foreground lg:block">
              {bot.guildId}
            </p>
            <p className={`text-xs tracking-wider uppercase ${statusClass(bot.status)}`}>
              {bot.status}
            </p>
            <div className="flex gap-4 lg:justify-end">
              <button
                type="button"
                className="text-xs tracking-wider uppercase hover:text-[var(--accent-brand)] disabled:opacity-30"
                disabled={bot.status === "running" || bot.status === "disabled"}
                onClick={() => setStatus(bot.id, "running")}
              >
                Start
              </button>
              <button
                type="button"
                className="text-xs tracking-wider uppercase hover:text-[var(--accent-brand)] disabled:opacity-30"
                disabled={bot.status !== "running"}
                onClick={() => setStatus(bot.id, "stopped")}
              >
                Stop
              </button>
              <button
                type="button"
                className="text-xs tracking-wider uppercase hover:text-[#f87171] disabled:opacity-30"
                disabled={bot.status === "disabled"}
                onClick={() => setStatus(bot.id, "disabled")}
              >
                Disable
              </button>
            </div>
          </div>
        ))}
        {filtered.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-muted-foreground">
            No bots match that search.
          </p>
        ) : null}
      </div>
    </div>
  );
}
