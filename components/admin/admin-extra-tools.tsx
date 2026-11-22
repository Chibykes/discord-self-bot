"use client";

import { useMemo, useState } from "react";
import { toast } from "sonner";
import { UserCombobox } from "@/components/admin/user-combobox";
import {
  FriendWelcomePanel,
  errorMessage,
} from "@/components/extra-tools/friend-welcome-panel";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import {
  useCreateTool,
  useCreateToolAttachment,
  useDeleteToolAttachment,
  useUpdateTool,
  useUpdateToolAttachment,
} from "@/services/admin/mutations";
import { useAdminBots, useAdminTools } from "@/services/admin/queries";

const SYSTEM_OWNER = "system";

export function AdminExtraTools() {
  const [ownerId, setOwnerId] = useState("");
  const toolsQuery = useAdminTools({
    kind: "friend_welcome",
    ...(ownerId ? { userId: ownerId } : {}),
  });
  const botsQuery = useAdminBots({ limit: 100 });
  const createTool = useCreateTool();
  const updateTool = useUpdateTool();
  const createAttachment = useCreateToolAttachment();
  const updateAttachment = useUpdateToolAttachment();
  const deleteAttachment = useDeleteToolAttachment();

  const tools = useMemo(
    () => toolsQuery.data?.tools ?? [],
    [toolsQuery.data?.tools],
  );
  const selectedTool = useMemo(() => {
    if (!ownerId) return tools[0] ?? null;
    if (ownerId === SYSTEM_OWNER) {
      return tools.find((tool) => tool.ownerIsSystem) ?? null;
    }
    return tools.find((tool) => tool.userId === ownerId) ?? null;
  }, [ownerId, tools]);

  const bots = useMemo(() => {
    const all = botsQuery.data?.bots ?? [];
    const scoped = ownerId
      ? ownerId === SYSTEM_OWNER
        ? all.filter((bot) => bot.ownerIsSystem)
        : all.filter((bot) => bot.ownerId === ownerId)
      : selectedTool
        ? selectedTool.ownerIsSystem
          ? all.filter((bot) => bot.ownerIsSystem)
          : all.filter((bot) => bot.ownerId === selectedTool.userId)
        : all;
    return scoped.map((bot) => ({
      id: bot.id,
      status: bot.status,
      label: `#${bot.id} · ${
        bot.discordDisplayName || bot.discordUsername || bot.owner
      }`,
    }));
  }, [botsQuery.data?.bots, ownerId, selectedTool]);

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs tracking-[0.2em] text-[var(--accent-brand)] uppercase">
            {"// niche"}
          </p>
          <h2 className="font-display mt-3 text-4xl leading-none">EXTRA TOOLS</h2>
          <p className="mt-3 max-w-md text-sm text-muted-foreground">
            Manage niche bot add-ons per user (including System-owned admin
            bots). Friend Welcome DMs new friends when a request is accepted.
          </p>
        </div>
        <div className="space-y-2 sm:w-72">
          <Label className="text-xs tracking-wider uppercase">Filter owner</Label>
          <UserCombobox
            value={ownerId}
            onValueChange={setOwnerId}
            allowSystem
            excludeDisabled
            placeholder="All users"
          />
          {ownerId ? (
            <Button
              type="button"
              variant="ghost"
              className="px-0"
              onClick={() => setOwnerId("")}
            >
              Clear filter
            </Button>
          ) : null}
        </div>
      </div>

      {toolsQuery.isError ? (
        <p className="text-sm text-[#f87171]">
          {errorMessage(toolsQuery.error, "Could not load extra tools.")}
        </p>
      ) : null}

      {!ownerId && tools.length > 1 ? (
        <div className="border border-border bg-[var(--surface)]">
          <div className="border-b border-border px-4 py-3 text-[10px] tracking-wider text-muted-foreground uppercase">
            Friend Welcome tools
          </div>
          {tools.map((tool) => (
            <button
              key={tool.id}
              type="button"
              className="flex w-full items-center justify-between border-b border-border px-4 py-3 text-left last:border-0 hover:bg-muted/30"
              onClick={() =>
                setOwnerId(tool.ownerIsSystem ? SYSTEM_OWNER : tool.userId)
              }
            >
              <div>
                <p>
                  {tool.ownerIsSystem
                    ? "System"
                    : tool.ownerName || tool.ownerEmail || tool.userId}
                </p>
                <p className="font-mono text-[11px] text-muted-foreground">
                  {tool.attachments.length} bot
                  {tool.attachments.length === 1 ? "" : "s"} ·{" "}
                  {tool.enabled ? "enabled" : "disabled"}
                </p>
              </div>
              <span className="text-xs tracking-wider uppercase text-muted-foreground">
                Open
              </span>
            </button>
          ))}
        </div>
      ) : null}

      {toolsQuery.isPending ? (
        <p className="text-sm text-muted-foreground">Loading tools…</p>
      ) : ownerId || tools.length <= 1 ? (
        <div className="space-y-3">
          {selectedTool ? (
            <p className="text-sm text-muted-foreground">
              Owner:{" "}
              <span className="text-foreground">
                {selectedTool.ownerIsSystem
                  ? "System"
                  : selectedTool.ownerName ||
                    selectedTool.ownerEmail ||
                    selectedTool.userId}
              </span>
            </p>
          ) : ownerId ? (
            <p className="text-sm text-muted-foreground">
              No Friend Welcome tool for this owner yet.
            </p>
          ) : null}
          <FriendWelcomePanel
            tool={selectedTool}
            bots={bots}
            creating={createTool.isPending}
            updating={
              updateTool.isPending ||
              updateAttachment.isPending ||
              deleteAttachment.isPending
            }
            attaching={createAttachment.isPending}
            onCreate={() => {
              if (!ownerId) {
                toast.error("Pick an owner (or System) before creating a tool");
                return;
              }
              createTool.mutate(
                { kind: "friend_welcome", userId: ownerId },
                {
                  onSuccess: () => toast.success("Friend Welcome enabled"),
                  onError: (error) =>
                    toast.error(errorMessage(error, "Could not create tool")),
                },
              );
            }}
            onToggleEnabled={(enabled) => {
              if (!selectedTool) return;
              updateTool.mutate(
                { id: selectedTool.id, enabled },
                {
                  onSuccess: (result) =>
                    toast.success(
                      result.queuedBotIds.length
                        ? `Tool ${enabled ? "enabled" : "disabled"} — reconnecting bots`
                        : `Tool ${enabled ? "enabled" : "disabled"}`,
                    ),
                  onError: (error) =>
                    toast.error(errorMessage(error, "Could not update tool")),
                },
              );
            }}
            onAttach={({ botId, message }) => {
              if (!selectedTool) return;
              createAttachment.mutate(
                { toolId: selectedTool.id, botId, message },
                {
                  onSuccess: (result) =>
                    toast.success(
                      result.queued
                        ? `Bot #${botId} attached — reconnecting`
                        : `Bot #${botId} attached`,
                    ),
                  onError: (error) =>
                    toast.error(errorMessage(error, "Could not attach bot")),
                },
              );
            }}
            onUpdateAttachment={(attachmentId, input) => {
              if (!selectedTool) return;
              updateAttachment.mutate(
                { toolId: selectedTool.id, attachmentId, ...input },
                {
                  onSuccess: (result) =>
                    toast.success(
                      result.queued
                        ? "Attachment saved — reconnecting bot"
                        : "Attachment saved",
                    ),
                  onError: (error) =>
                    toast.error(
                      errorMessage(error, "Could not update attachment"),
                    ),
                },
              );
            }}
            onDeleteAttachment={(attachmentId) => {
              if (!selectedTool) return;
              deleteAttachment.mutate(
                { toolId: selectedTool.id, attachmentId },
                {
                  onSuccess: (result) =>
                    toast.success(
                      result.queued
                        ? "Bot detached — reconnecting"
                        : "Bot detached",
                    ),
                  onError: (error) =>
                    toast.error(errorMessage(error, "Could not detach bot")),
                },
              );
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
