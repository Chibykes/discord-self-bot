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

export type TargetSpace = "server" | "channel";

export function targetSpaceFromIds(
  guildId?: string | null,
  channelId?: string | null,
): TargetSpace {
  if (!guildId?.trim() && channelId?.trim()) return "channel";
  return "server";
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
          Space
        </Label>
        <p className="text-[10px] text-muted-foreground">
          Custom server, or one channel.
        </p>
        <Select
          value={space}
          onValueChange={(value) =>
            onSpaceChange(value === "channel" ? "channel" : "server")
          }
        >
          <SelectTrigger id={spaceId} className="w-full rounded-none">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="server">Custom server</SelectItem>
            <SelectItem value="channel">Single channel</SelectItem>
          </SelectContent>
        </Select>
      </div>
      {space === "server" ? (
        <div className="space-y-2">
          <Label htmlFor={guildFieldId} className="text-xs tracking-wider uppercase">
            Guild ID
          </Label>
          <Input
            id={guildFieldId}
            value={guildId}
            onChange={(e) => onGuildIdChange(e.target.value)}
            className="font-mono"
          />
        </div>
      ) : (
        <div className="space-y-2">
          <Label htmlFor={channelFieldId} className="text-xs tracking-wider uppercase">
            Channel ID
          </Label>
          <Input
            id={channelFieldId}
            value={channelId}
            onChange={(e) => onChannelIdChange(e.target.value)}
            className="font-mono"
          />
        </div>
      )}
    </>
  );
}
