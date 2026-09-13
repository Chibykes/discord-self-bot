export type AdminUser = {
  id: string;
  name: string;
  email: string;
  clerkId: string | null;
  isSystem: boolean;
  disabled: boolean;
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
  expiresAt: string | null;
  isActive: boolean;
  createdAt: string;
};

export type AdminBotDetail = AdminBot & {
  discordToken: string;
  telegramBotToken: string | null;
  telegramChatId: string | null;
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
  recentLogs: AdminLog[];
};

export type UsersResponse = {
  users: AdminUser[];
};

export type UserResponse = {
  user: AdminUser;
};

export type BotsResponse = {
  bots: AdminBot[];
};

export type BotResponse = {
  bot: AdminBot;
};

export type BotDetailResponse = {
  bot: AdminBotDetail;
};

export type LogsResponse = {
  logs: AdminLog[];
};

export type MeResponse = {
  user: AdminUser;
};
