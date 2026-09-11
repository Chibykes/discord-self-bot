export interface Config {
  ID: number;
  OWNER: string;
  DISCORD_TOKEN: string;
  DISCORD_CHANNEL_ID: string;
  GUILD_ID?: string;
  TELEGRAM_BOT_TOKEN?: string | null;
  TELEGRAM_CHAT_ID?: string | null;
  PREFERRED_NOTIFICATION_METHOD?: "discord" | "telegram";
  EXPIRES_AT?: string | null;
}
