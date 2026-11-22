"use client";

import { toast } from "sonner";
import {
  FriendWelcomePanel,
  errorMessage,
} from "@/components/extra-tools/friend-welcome-panel";
import {
  useCreateMyTool,
  useCreateMyToolAttachment,
  useDeleteMyToolAttachment,
  useUpdateMyTool,
  useUpdateMyToolAttachment,
} from "@/services/me/mutations";
import { useMe, useMyBots, useMyTools } from "@/services/me/queries";

export function UserExtraTools() {
  const me = useMe();
  const locked = me.data?.user.disabled === true;
  const toolsQuery = useMyTools({ kind: "friend_welcome" });
  const botsQuery = useMyBots();
  const createTool = useCreateMyTool();
  const updateTool = useUpdateMyTool();
  const createAttachment = useCreateMyToolAttachment();
  const updateAttachment = useUpdateMyToolAttachment();
  const deleteAttachment = useDeleteMyToolAttachment();

  const tool = toolsQuery.data?.tools[0] ?? null;
  const bots = (botsQuery.data?.bots ?? []).map((bot) => ({
    id: bot.id,
    status: bot.status,
    label: `#${bot.id} · ${
      bot.discordDisplayName || bot.discordUsername || bot.owner
    }`,
  }));

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div>
        <p className="text-xs tracking-[0.2em] text-[var(--accent-brand)] uppercase">
          {"// niche"}
        </p>
        <h2 className="font-display mt-3 text-4xl leading-none">EXTRA TOOLS</h2>
        <p className="mt-3 max-w-md text-sm text-muted-foreground">
          Optional add-ons attached to your bots. Friend Welcome DMs new friends
          when a request is accepted.
        </p>
      </div>

      {toolsQuery.isError ? (
        <p className="text-sm text-[#f87171]">
          {errorMessage(toolsQuery.error, "Could not load extra tools.")}
        </p>
      ) : null}

      {toolsQuery.isPending ? (
        <p className="text-sm text-muted-foreground">Loading tools…</p>
      ) : (
        <FriendWelcomePanel
          tool={tool}
          bots={bots}
          locked={locked}
          creating={createTool.isPending}
          updating={
            updateTool.isPending ||
            updateAttachment.isPending ||
            deleteAttachment.isPending
          }
          attaching={createAttachment.isPending}
          onCreate={() =>
            createTool.mutate(
              { kind: "friend_welcome" },
              {
                onSuccess: () => toast.success("Friend Welcome enabled"),
                onError: (error) =>
                  toast.error(errorMessage(error, "Could not create tool")),
              },
            )
          }
          onToggleEnabled={(enabled) => {
            if (!tool) return;
            updateTool.mutate(
              { id: tool.id, enabled },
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
            if (!tool) return;
            createAttachment.mutate(
              { toolId: tool.id, botId, message },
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
            if (!tool) return;
            updateAttachment.mutate(
              { toolId: tool.id, attachmentId, ...input },
              {
                onSuccess: (result) =>
                  toast.success(
                    result.queued
                      ? "Attachment saved — reconnecting bot"
                      : "Attachment saved",
                  ),
                onError: (error) =>
                  toast.error(errorMessage(error, "Could not update attachment")),
              },
            );
          }}
          onDeleteAttachment={(attachmentId) => {
            if (!tool) return;
            deleteAttachment.mutate(
              { toolId: tool.id, attachmentId },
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
      )}
    </div>
  );
}
