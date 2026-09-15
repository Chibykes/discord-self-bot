"use client";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type TargetSpace = "create" | "server" | "channel";

export function targetSpaceFromIds(
  guildId?: string | null,
  channelId?: string | null,
): TargetSpace {
  if (guildId?.trim()) return "server";
  if (channelId?.trim()) return "channel";
  return "create";
}

function parseSpace(value: string): TargetSpace {
  if (value === "channel") return "channel";
  if (value === "server") return "server";
  return "create";
}

export function TargetSpaceFields({
  space,
  onSpaceChange,
  guildId,
  onGuildIdChange,
  channelId,
  onChannelIdChange,
  idPrefix = "",
}: {
  space: TargetSpace;
  onSpaceChange: (space: TargetSpace) => void;
  guildId: string;
  onGuildIdChange: (value: string) => void;
  channelId: string;
  onChannelIdChange: (value: string) => void;
  idPrefix?: string;
}) {
  const spaceId = `${idPrefix}space`;
  const guildFieldId = `${idPrefix}guildId`;
  const channelFieldId = `${idPrefix}channelId`;

  return (
    <>
      <div className="space-y-2">
        <Label htmlFor={spaceId} className="text-xs tracking-wider uppercase">
          Where to send alerts?
        </Label>
        <p className="text-[10px] text-muted-foreground">
          Default: create a private server named after your Discord display name.
        </p>
        <Select
          value={space}
          onValueChange={(value) => onSpaceChange(parseSpace(value))}
        >
          <SelectTrigger id={spaceId} className="w-full rounded-none">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="create">Create a new server</SelectItem>
            <SelectItem value="server">Custom server</SelectItem>
            <SelectItem value="channel">Single channel</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {space === "create" ? (
        <p className="text-xs text-muted-foreground">
          On start we create a private server named after your Discord display
          name plus &quot;Server&quot; (or reuse it) and save the guild id. Join
          alerts open a channel named after each server members join.
        </p>
      ) : null}
      {space === "server" ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <Label
              htmlFor={guildFieldId}
              className="text-xs tracking-wider uppercase"
            >
              Guild ID
            </Label>
            <a
              href="https://cybrance.mintlify.app/discord-bots/frequent-questions/how-to-find-guild-id"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[10px] tracking-wider text-muted-foreground uppercase underline-offset-2 hover:text-[var(--accent-brand)] hover:underline"
            >
              How to get guild ID
            </a>
          </div>
          <Input
            id={guildFieldId}
            value={guildId}
            onChange={(e) => onGuildIdChange(e.target.value)}
            className="font-mono"
          />
        </div>
      ) : null}
      {space === "channel" ? (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <Label
              htmlFor={channelFieldId}
              className="text-xs tracking-wider uppercase"
            >
              Channel ID
            </Label>
            <a
              href="https://cybrance.mintlify.app/discord-bots/frequent-questions/how-to-find-channel-id"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[10px] tracking-wider text-muted-foreground uppercase underline-offset-2 hover:text-[var(--accent-brand)] hover:underline"
            >
              How to get channel ID
            </a>
          </div>
          <Input
            id={channelFieldId}
            value={channelId}
            onChange={(e) => onChannelIdChange(e.target.value)}
            className="font-mono"
          />
        </div>
      ) : null}
    </>
  );
}
