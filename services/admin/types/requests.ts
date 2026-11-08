export type ListUsersParams = {
  q?: string;
  limit?: number;
};

export type CreateUserRequest = {
  name: string;
  email: string;
  clerkId?: string;
};

export type UpdateUserRequest = {
  name?: string;
  email?: string;
  disabled?: boolean;
};

export type ListBotsParams = {
  q?: string;
  status?: string;
  limit?: number;
};

export type CreateBotRequest = {
  userId?: string;
  discordToken: string;
  channelId?: string;
  guildId?: string;
  notificationMethod?: string;
  telegramBotToken?: string;
  telegramChatId?: string;
  expiresAt?: string;
  periods?: number;
  autoRenew?: boolean;
  notes?: string;
  joinMessageTemplate?: string;
};

export type UpdateBotRequest = {
  userId?: string;
  discordToken?: string;
  channelId?: string;
  guildId?: string;
  notificationMethod?: string;
  telegramBotToken?: string;
  telegramChatId?: string;
  expiresAt?: string;
  autoRenew?: boolean;
  notes?: string;
  joinMessageTemplate?: string;
};

export type ListLogsParams = {
  q?: string;
  level?: string;
  botId?: number;
  userId?: string;
  limit?: number;
};

export type BotStatusAction =
  | "start"
  | "stop"
  | "restart"
  | "disable"
  | "enable";
