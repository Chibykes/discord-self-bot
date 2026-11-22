import type { BotExtraToolRef } from "@/services/extra-tools/types";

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
  extraTools: BotExtraToolRef[];
  ownerIsSystem?: boolean;
};

export type AdminBotDetail = AdminBot & {
  /** Masked hint only — never the raw secret. */
  discordToken: string;
  telegramBotToken: string | null;
  telegramChatId: string | null;
  hasDiscordToken: boolean;
  hasTelegramBotToken: boolean;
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
  /** True when Discord connect/destroy continues after the HTTP response. */
  queued?: boolean;
};

export type BotDetailResponse = {
  bot: AdminBotDetail;
  queued?: boolean;
};

export type LogsResponse = {
  logs: AdminLog[];
};

export type MeResponse = {
  user: AdminUser;
};

export type WalletLedgerEntry = {
  id: string;
  amount: number;
  balanceAfter: number;
  type: string;
  reference: string | null;
  botId: number | null;
  meta: unknown;
  createdAt: string;
};

export type WalletResponse = {
  balance: number;
  ledger: WalletLedgerEntry[];
};

export type BotPrice = {
  id: string;
  creditsPerPeriod: number;
  periodDays: number;
  updatedAt: string;
};

export type CurrencyRate = {
  code: string;
  creditsPerUnit: number;
  isActive?: boolean;
  updatedAt?: string;
};

export type DepositMethod = {
  id: string;
  name: string;
  provider: string;
  fiatCode: string;
  config: Record<string, unknown>;
  isEnabled?: boolean;
  sortOrder?: number;
  updatedAt?: string;
};

export type BillingResponse = {
  balance: number;
  botPrice: BotPrice;
  rates: CurrencyRate[];
  depositMethods: DepositMethod[];
};

export type DepositInit = {
  depositId: string;
  reference: string;
  authorizationUrl: string;
  accessCode: string;
  fiatAmount: number;
  creditsAmount: number;
  fiatCode: string;
  publicKey: string;
};

export type AdminDeposit = {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  methodId: string;
  methodName: string;
  provider: string;
  fiatCode: string;
  fiatAmount: number;
  creditsAmount: number;
  status: string;
  providerReference: string;
  createdAt: string;
  updatedAt: string;
};
