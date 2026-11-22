import "server-only";

import type { ActionKind } from "@/generated/prisma/enums";

export type JoinNotificationConfig = {
  preferredNotificationMethod: "discord" | "telegram";
  guildId: string | null;
  discordChannelId: string | null;
  telegramBotToken: string | null;
  telegramChatId: string | null;
  joinMessageTemplate: "standard" | "legacy";
};

export type FriendWelcomeConfig = {
  message: string;
};

export type ActionConfigMap = {
  join_notification: JoinNotificationConfig;
  friend_welcome: FriendWelcomeConfig;
};

export type ParsedBotAction<K extends ActionKind = ActionKind> = {
  kind: K;
  enabled: boolean;
  config: ActionConfigMap[K];
};

export type EnabledActions = {
  join_notification: boolean;
  friend_welcome: boolean;
};
