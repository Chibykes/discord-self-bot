"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { ApiError } from "@/lib/api";
import { ACTION_ICONS } from "@/lib/action-icons";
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
import {
  TargetSpaceFields,
  targetSpaceFromIds,
} from "@/components/bots/target-space";
import {
  TelegramFields,
  telegramMissing,
} from "@/components/bots/telegram-fields";
import {
  JoinMessageTemplateField,
  type JoinMessageTemplate,
} from "@/components/bots/join-message-template-field";
import { useMyBotActions } from "@/services/me/queries";
import { useUpsertMyBotAction } from "@/services/me/mutations";
import { useAdminBotActions } from "@/services/admin/queries";
import { useUpsertBotAction } from "@/services/admin/mutations";
import type { ActionKind, BotAction } from "@/services/actions/types";

type Role = "admin" | "user";

/** Shape of the join_notification action's config — mirrors server/lib/actions/types.ts. */
type JoinNotificationConfig = {
  preferredNotificationMethod?: "discord" | "telegram";
  guildId?: string | null;
  discordChannelId?: string | null;
  telegramBotToken?: string | null;
  telegramChatId?: string | null;
  joinMessageTemplate?: "standard" | "legacy";
};

/** Shape of the friend_welcome action's config — mirrors server/lib/actions/types.ts. */
type FriendWelcomeConfig = {
  message?: string;
};

function errorMessage(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}

function saveToast(label: string, queued: boolean | undefined) {
  toast.success(
    queued
      ? `${label} saved — Discord reconnect runs in background`
      : `${label} saved`,
  );
}

function joinStateFromConfig(config?: Partial<JoinNotificationConfig>) {
  return {
    space: targetSpaceFromIds(config?.guildId, config?.discordChannelId),
    guildId: config?.guildId ?? "",
    channelId: config?.discordChannelId ?? "",
    notificationMethod: config?.preferredNotificationMethod ?? "discord",
    telegramBotToken: "",
    telegramChatId: config?.telegramChatId ?? "",
    joinMessageTemplate: (config?.joinMessageTemplate === "legacy"
      ? "legacy"
      : "standard") as JoinMessageTemplate,
  };
}

function JoinNotificationCard({
  action,
  pending,
  onSave,
}: {
  action: BotAction | undefined;
  pending: boolean;
  onSave: (input: {
    enabled: boolean;
    config: JoinNotificationConfig;
  }) => void;
}) {
  const config = (action?.config ?? {}) as JoinNotificationConfig;
  const [enabled, setEnabled] = useState(action?.enabled ?? false);
  const [form, setForm] = useState(joinStateFromConfig(config));
  const hasTelegramToken = Boolean(config.telegramBotToken);

  useEffect(() => {
    // Re-sync local form state only when the server payload changes.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEnabled(action?.enabled ?? false);
    setForm(joinStateFromConfig(config));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [action?.enabled, action?.config]);

  const Icon = ACTION_ICONS.join_notification.Icon;

  function save() {
    if (form.space === "server" && !form.guildId.trim()) {
      toast.error("Guild id is required");
      return;
    }
    if (form.space === "channel" && !form.channelId.trim()) {
      toast.error("Channel id is required");
      return;
    }
    if (
      telegramMissing(form.notificationMethod, form.telegramBotToken, form.telegramChatId, {
        allowEmptyToken: hasTelegramToken,
      })
    ) {
      toast.error("Telegram bot token and chat id are required");
      return;
    }

    onSave({
      enabled,
      config: {
        preferredNotificationMethod: form.notificationMethod === "telegram" ? "telegram" : "discord",
        guildId: form.space === "server" ? form.guildId.trim() : null,
        discordChannelId: form.space === "channel" ? form.channelId.trim() : null,
        joinMessageTemplate: form.joinMessageTemplate,
        telegramChatId: form.notificationMethod === "telegram" ? form.telegramChatId.trim() || null : null,
        ...(form.telegramBotToken.trim()
          ? { telegramBotToken: form.telegramBotToken.trim() }
          : {}),
      },
    });
  }

  return (
    <div className="space-y-5 border border-border bg-[var(--surface)] px-5 py-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 text-[var(--accent-brand)]">
            <Icon size={20} color="currentColor" variant="Linear" />
          </span>
          <div>
            <p className="text-xs tracking-[0.2em] text-[var(--accent-brand)] uppercase">
              Join notification
            </p>
            <h3 className="font-display mt-1 text-xl">ALERT ON NEW MEMBER</h3>
            <p className="mt-2 max-w-lg text-sm text-muted-foreground">
              Notify when someone joins the target space. Runs only while the
              bot is running.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <Label htmlFor="join-enabled" className="text-xs tracking-wider uppercase">
            {enabled ? "Enabled" : "Disabled"}
          </Label>
          <Switch
            id="join-enabled"
            checked={enabled}
            disabled={pending}
            onCheckedChange={setEnabled}
          />
        </div>
      </div>

      <div className="grid gap-4 border-t border-border pt-5">
        <TargetSpaceFields
          idPrefix="join-"
          space={form.space}
          onSpaceChange={(space) => setForm((f) => ({ ...f, space }))}
          guildId={form.guildId}
          onGuildIdChange={(guildId) => setForm((f) => ({ ...f, guildId }))}
          channelId={form.channelId}
          onChannelIdChange={(channelId) => setForm((f) => ({ ...f, channelId }))}
        />
        <div className="space-y-2">
          <Label htmlFor="join-method" className="text-xs tracking-wider uppercase">
            Notify via
          </Label>
          <Select
            value={form.notificationMethod}
            onValueChange={(value) =>
              setForm((f) => ({
                ...f,
                notificationMethod: value === "telegram" ? "telegram" : "discord",
              }))
            }
          >
            <SelectTrigger id="join-method" className="w-full rounded-none">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="discord">Discord</SelectItem>
              <SelectItem value="telegram">Telegram</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <TelegramFields
          idPrefix="join-"
          method={form.notificationMethod}
          token={form.telegramBotToken}
          onTokenChange={(telegramBotToken) => setForm((f) => ({ ...f, telegramBotToken }))}
          chatId={form.telegramChatId}
          onChatIdChange={(telegramChatId) => setForm((f) => ({ ...f, telegramChatId }))}
          tokenRequired={!hasTelegramToken}
          tokenHint={hasTelegramToken ? (config.telegramBotToken ?? undefined) : undefined}
        />
        <JoinMessageTemplateField
          id="join-template"
          value={form.joinMessageTemplate}
          onChange={(joinMessageTemplate) => setForm((f) => ({ ...f, joinMessageTemplate }))}
        />
      </div>

      <div className="flex justify-end">
        <Button onClick={save} disabled={pending}>
          Save
        </Button>
      </div>
    </div>
  );
}

function FriendWelcomeCard({
  action,
  pending,
  onSave,
}: {
  action: BotAction | undefined;
  pending: boolean;
  onSave: (input: { enabled: boolean; config: FriendWelcomeConfig }) => void;
}) {
  const config = (action?.config ?? {}) as FriendWelcomeConfig;
  const [enabled, setEnabled] = useState(action?.enabled ?? false);
  const [message, setMessage] = useState(config.message ?? "");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setEnabled(action?.enabled ?? false);
    setMessage(config.message ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [action]);

  const Icon = ACTION_ICONS.friend_welcome.Icon;

  function save() {
    if (!message.trim()) {
      toast.error("Welcome message is required");
      return;
    }
    onSave({ enabled, config: { message: message.trim() } });
  }

  return (
    <div className="space-y-5 border border-border bg-[var(--surface)] px-5 py-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 text-[var(--accent-brand)]">
            <Icon size={20} color="currentColor" variant="Linear" />
          </span>
          <div>
            <p className="text-xs tracking-[0.2em] text-[var(--accent-brand)] uppercase">
              Friend welcome
            </p>
            <h3 className="font-display mt-1 text-xl">AUTO DM ON FRIEND</h3>
            <p className="mt-2 max-w-lg text-sm text-muted-foreground">
              DM a custom welcome message when a Discord friendship becomes
              active. Runs only while the bot is running.
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <Label htmlFor="friend-enabled" className="text-xs tracking-wider uppercase">
            {enabled ? "Enabled" : "Disabled"}
          </Label>
          <Switch
            id="friend-enabled"
            checked={enabled}
            disabled={pending}
            onCheckedChange={setEnabled}
          />
        </div>
      </div>

      <div className="space-y-2 border-t border-border pt-5">
        <Label htmlFor="friend-message" className="text-xs tracking-wider uppercase">
          Welcome message
        </Label>
        <textarea
          id="friend-message"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          rows={3}
          maxLength={2000}
          placeholder="Hey! Thanks for accepting my friend request."
          className="w-full resize-y border border-input bg-transparent px-3 py-2 text-sm outline-none focus-visible:border-ring"
        />
      </div>

      <div className="flex justify-end">
        <Button onClick={save} disabled={pending}>
          Save
        </Button>
      </div>
    </div>
  );
}

export function BotActionsPanel({ botId, role }: { botId: number; role: Role }) {
  const isUser = role === "user";
  const isAdmin = role === "admin";

  const myActions = useMyBotActions(botId, isUser);
  const adminActions = useAdminBotActions(botId, isAdmin);
  const upsertMy = useUpsertMyBotAction();
  const upsertAdmin = useUpsertBotAction();

  const query = isUser ? myActions : adminActions;
  const mutation = isUser ? upsertMy : upsertAdmin;

  const actions = query.data?.actions ?? [];
  const joinAction = actions.find((a) => a.kind === "join_notification");
  const friendAction = actions.find((a) => a.kind === "friend_welcome");

  function save(
    kind: ActionKind,
    label: string,
    input: { enabled: boolean; config: Record<string, unknown> },
  ) {
    mutation.mutate(
      { botId, kind, ...input },
      {
        onSuccess: (result) => saveToast(label, result?.queued),
        onError: (error) => toast.error(errorMessage(error, `Could not save ${label.toLowerCase()}`)),
      },
    );
  }

  return (
    <section className="space-y-6">
      <div>
        <p className="text-xs tracking-[0.2em] text-[var(--accent-brand)] uppercase">
          {"// actions"}
        </p>
        <h2 className="font-display mt-2 text-2xl">ACTIONS</h2>
        <p className="mt-2 max-w-lg text-sm text-muted-foreground">
          Toggle and configure what this bot does automatically.
        </p>
      </div>

      {query.isError ? (
        <p className="text-sm text-[#f87171]">
          {errorMessage(query.error, "Could not load actions.")}
        </p>
      ) : null}
      {query.isPending ? (
        <p className="text-sm text-muted-foreground">Loading actions.</p>
      ) : null}

      {!query.isPending && !query.isError ? (
        <div className="space-y-4">
          <JoinNotificationCard
            action={joinAction}
            pending={mutation.isPending}
            onSave={(input) => save("join_notification", "Join notification", input)}
          />
          <FriendWelcomeCard
            action={friendAction}
            pending={mutation.isPending}
            onSave={(input) => save("friend_welcome", "Friend welcome", input)}
          />
        </div>
      ) : null}
    </section>
  );
}
