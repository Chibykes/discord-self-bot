"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ApiError } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type {
  ExtraTool,
  ExtraToolAttachment,
} from "@/services/extra-tools/types";

type BotOption = {
  id: number;
  label: string;
  status: string;
};

type FriendWelcomePanelProps = {
  tool: ExtraTool | null;
  bots: BotOption[];
  locked?: boolean;
  creating?: boolean;
  updating?: boolean;
  attaching?: boolean;
  onCreate: () => void;
  onToggleEnabled: (enabled: boolean) => void;
  onAttach: (input: { botId: number; message: string }) => void;
  onUpdateAttachment: (
    attachmentId: string,
    input: { message?: string; enabled?: boolean }
  ) => void;
  onDeleteAttachment: (attachmentId: string) => void;
};

function errorMessage(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}

function botLabel(attachment: ExtraToolAttachment) {
  const name =
    attachment.bot.discordDisplayName ||
    attachment.bot.discordUsername ||
    attachment.bot.owner;
  return `#${attachment.botId} · ${name}`;
}

export function FriendWelcomePanel({
  tool,
  bots,
  locked = false,
  creating = false,
  updating = false,
  attaching = false,
  onCreate,
  onToggleEnabled,
  onAttach,
  onUpdateAttachment,
  onDeleteAttachment,
}: FriendWelcomePanelProps) {
  const [botId, setBotId] = useState("");
  const [message, setMessage] = useState(
    "Hey! Thanks for accepting my friend request."
  );
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const attachedIds = useMemo(
    () => new Set((tool?.attachments ?? []).map((row) => row.botId)),
    [tool?.attachments]
  );
  const availableBots = bots.filter((bot) => !attachedIds.has(bot.id));

  function attach() {
    const id = Number(botId);
    if (!Number.isInteger(id) || id <= 0) {
      toast.error("Pick a bot to attach");
      return;
    }
    if (!message.trim()) {
      toast.error("Welcome message is required");
      return;
    }
    onAttach({ botId: id, message: message.trim() });
    setBotId("");
  }

  if (!tool) {
    return (
      <div className="border border-border bg-[var(--surface)] px-5 py-8">
        <p className="text-xs tracking-[0.2em] text-[var(--accent-brand)] uppercase">
          Friend welcome
        </p>
        <h3 className="font-display mt-2 text-2xl">NOT SET UP</h3>
        <p className="mt-2 max-w-lg text-sm text-muted-foreground">
          When a Discord friendship becomes active, attached bots DM a custom
          welcome message. Create the tool, then attach one or more bots.
        </p>
        <Button
          className="mt-6"
          onClick={onCreate}
          disabled={locked || creating}
        >
          {creating ? "Creating…" : "Enable Friend Welcome"}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6 border border-border bg-[var(--surface)] px-5 py-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <p className="text-xs tracking-[0.2em] text-[var(--accent-brand)] uppercase">
            Friend welcome
          </p>
          <h3 className="font-display mt-2 text-2xl">AUTO DM ON FRIEND</h3>
          <p className="mt-2 max-w-lg text-sm text-muted-foreground">
            Runs only while the bot is running and this tool is enabled. Each
            bot keeps its own message.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Label
            htmlFor={`tool-enabled-${tool.id}`}
            className="text-xs tracking-wider uppercase"
          >
            {tool.enabled ? "Enabled" : "Disabled"}
          </Label>
          <Switch
            id={`tool-enabled-${tool.id}`}
            checked={tool.enabled}
            disabled={locked || updating}
            onCheckedChange={(checked) => onToggleEnabled(checked)}
          />
        </div>
      </div>

      <div className="grid gap-3 border border-border p-4">
        <p className="text-[10px] tracking-wider text-muted-foreground uppercase">
          Attach bot
        </p>
        <div className="flex flex-col gap-3">
          <div className="space-y-2">
            <Label className="text-xs tracking-wider uppercase">Bot</Label>
            <Select
              value={botId}
              onValueChange={setBotId}
              disabled={locked || availableBots.length === 0}
            >
              <SelectTrigger className="w-full rounded-none">
                <SelectValue
                  placeholder={
                    availableBots.length === 0 ? "No bots left" : "Select bot"
                  }
                />
              </SelectTrigger>
              <SelectContent>
                {availableBots.map((bot) => (
                  <SelectItem key={bot.id} value={String(bot.id)}>
                    {bot.label} ({bot.status})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label
              htmlFor={`welcome-message-${tool.id}`}
              className="text-xs tracking-wider uppercase"
            >
              Welcome message
            </Label>
            <textarea
              id={`welcome-message-${tool.id}`}
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              rows={3}
              disabled={locked}
              className="w-full resize-y border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring"
              placeholder="Message sent as a DM to the new friend"
            />
          </div>
          <Button
            onClick={attach}
            disabled={locked || attaching || availableBots.length === 0}
          >
            Attach
          </Button>
        </div>
      </div>

      <div className="border border-border">
        <div className="border-b border-border px-4 py-3 text-[10px] tracking-wider text-muted-foreground uppercase">
          Attached bots ({tool.attachments.length})
        </div>
        {tool.attachments.map((attachment) => {
          const draft = drafts[attachment.id] ?? attachment.message;
          return (
            <div
              key={attachment.id}
              className="grid gap-3 border-b border-border px-4 py-4 last:border-0 lg:grid-cols-[1fr_auto]"
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <p className="font-mono text-sm text-[var(--accent-brand)]">
                    {botLabel(attachment)}
                  </p>
                  <p className="text-xs tracking-wider uppercase text-muted-foreground">
                    {attachment.bot.status}
                  </p>
                  <div className="flex items-center gap-2">
                    <Label
                      htmlFor={`att-enabled-${attachment.id}`}
                      className="text-[10px] tracking-wider uppercase"
                    >
                      {attachment.enabled ? "On" : "Off"}
                    </Label>
                    <Switch
                      id={`att-enabled-${attachment.id}`}
                      size="sm"
                      checked={attachment.enabled}
                      disabled={locked || updating}
                      onCheckedChange={(checked) =>
                        onUpdateAttachment(attachment.id, { enabled: checked })
                      }
                    />
                  </div>
                </div>
                <textarea
                  value={draft}
                  onChange={(e) =>
                    setDrafts((prev) => ({
                      ...prev,
                      [attachment.id]: e.target.value,
                    }))
                  }
                  rows={3}
                  disabled={locked}
                  className="w-full resize-y border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring"
                />
              </div>
              <div className="flex flex-wrap gap-2 lg:flex-col lg:items-stretch">
                <Button
                  variant="outline"
                  disabled={
                    locked ||
                    updating ||
                    draft.trim() === attachment.message.trim()
                  }
                  onClick={() => {
                    if (!draft.trim()) {
                      toast.error("Welcome message is required");
                      return;
                    }
                    onUpdateAttachment(attachment.id, {
                      message: draft.trim(),
                    });
                  }}
                >
                  Save message
                </Button>
                <Button
                  variant="ghost"
                  disabled={locked || updating}
                  onClick={() => onDeleteAttachment(attachment.id)}
                >
                  Detach
                </Button>
              </div>
            </div>
          );
        })}
        {tool.attachments.length === 0 ? (
          <p className="px-4 py-8 text-center text-sm text-muted-foreground">
            No bots attached yet.
          </p>
        ) : null}
      </div>
    </div>
  );
}

export { errorMessage };
