export { AdminServiceError } from "./admin";

export type { ApiFailure, ApiFieldError, ApiResponse, ApiSuccess } from "./http";

export type {
  AdminBot,
  AdminBotDetail,
  AdminLog,
  AdminOverview,
  AdminUser,
  BotActionResult,
  BotDetailActionResult,
  BotRecord,
  BotStatus,
  CreateBotInput,
  CreateUserInput,
  ListBotsQuery,
  ListLogsQuery,
  ListQuery,
  LogRecord,
  NotificationMethod,
  UpdateBotInput,
  UpdateUserInput,
  UserRecord,
  WriteLogInput,
} from "./admin";

export interface Config {
  ID: number;
  OWNER: string;
  DISCORD_TOKEN: string;
  DISCORD_CHANNEL_ID: string;
  GUILD_ID?: string;
  TELEGRAM_BOT_TOKEN?: string | null;
  TELEGRAM_CHAT_ID?: string | null;
  PREFERRED_NOTIFICATION_METHOD?: "discord" | "telegram";
  JOIN_MESSAGE_TEMPLATE?: "standard" | "legacy";
  EXPIRES_AT?: string | null;
  /** DM sent when friendship becomes FRIEND; null/empty disables handler */
  FRIEND_WELCOME_MESSAGE?: string | null;
  ENABLED_ACTIONS?: {
    join_notification: boolean;
    friend_welcome: boolean;
  };
}
