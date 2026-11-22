import type { BotStatus, LogLevel, NotificationMethod } from "@/generated/prisma/enums";

export class AdminServiceError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "AdminServiceError";
  }
}

export type AdminUser = {
  id: string;
  name: string;
  email: string;
  clerkId: string | null;
  isSystem: boolean;
  disabled: boolean;
  creditBalance: number;
  botCount: number;
  createdAt: string;
};

export type AdminBot = {
  id: number;
  owner: string;
  ownerId: string | null;
  discordUserId: string | null;
  discordUsername: string | null;
  discordDisplayName: string | null;
  guildId: string | null;
  channelId: string | null;
  status: string;
  notificationMethod: string;
  joinMessageTemplate: string;
  expiresAt: string | null;
  autoRenew: boolean;
  isActive: boolean;
  notes: string | null;
  createdAt: string;
};

export type AdminBotDetail = AdminBot & {
  discordToken: string;
  telegramBotToken: string | null;
  telegramChatId: string | null;
  hasDiscordToken: boolean;
  hasTelegramBotToken: boolean;
};

/** Status flip returned immediately; Discord connect/destroy finishes in-process. */
export type BotActionResult = {
  bot: AdminBot;
  queued: boolean;
};

export type BotDetailActionResult = {
  bot: AdminBotDetail;
  queued: boolean;
};

export type AdminLog = {
  id: string;
  level: string;
  message: string;
  botId: number | null;
  userId: string | null;
  owner: string | null;
  createdAt: string;
};

export type AdminOverview = {
  users: number;
  disabledUsers: number;
  bots: number;
  runningBots: number;
  stoppedBots: number;
  disabledBots: number;
  expiredBots: number;
  recentLogs: AdminLog[];
};

export type ListQuery = {
  q?: string;
  limit?: number;
};

export type CreateUserInput = {
  name: string;
  email: string;
  clerkId?: string;
};

export type UpdateUserInput = {
  name?: string;
  email?: string;
  disabled?: boolean;
};

export type ListBotsQuery = ListQuery & {
  status?: string;
};

export type CreateBotInput = {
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

export type UpdateBotInput = {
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

export type ListLogsQuery = ListQuery & {
  level?: string;
  botId?: number;
  userId?: string;
};

export type UserRecord = {
  id: string;
  name: string;
  email: string;
  clerkId: string | null;
  isSystem: boolean;
  disabled: boolean;
  creditBalance: number;
  createdAt: Date;
  _count?: { bots: number };
};

export type BotRecord = {
  id: number;
  owner: string;
  userId: string | null;
  guildId: string | null;
  discordChannelId: string | null;
  discordUserId: string | null;
  discordUsername: string | null;
  discordDisplayName: string | null;
  discordToken: string;
  telegramBotToken: string | null;
  telegramChatId: string | null;
  status: string;
  preferredNotificationMethod: string;
  joinMessageTemplate: string;
  expiresAt: Date | null;
  autoRenew: boolean;
  notes: string | null;
  createdAt: Date;
  isActive: boolean;
  extraToolAttachments?: Array<{
    enabled: boolean;
    extraTool: { kind: string; enabled: boolean };
  }>;
  user?: { isSystem?: boolean } | null;
};

export type LogRecord = {
  id: string;
  level: string;
  message: string;
  botId: number | null;
  userId: string | null;
  createdAt: Date;
  user?: { name: string } | null;
};

export type WriteLogInput = {
  level: LogLevel;
  message: string;
  botId?: number;
  userId?: string;
};

export type { BotStatus, NotificationMethod };
