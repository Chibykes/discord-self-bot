import "server-only";

import { TokenCrypto } from "@/server/lib/token-crypto";
import type { BotRecord, LogRecord, UserRecord } from "@/server/types";

export const botActionsInclude = {
  actions: { select: { kind: true, enabled: true } },
} as const;

export class AdminUtils {
  static isUniqueConstraintError(error: unknown) {
    return (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2002"
    );
  }

  static serializeUser(user: UserRecord) {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      clerkId: user.clerkId,
      isSystem: user.isSystem,
      disabled: user.disabled,
      creditBalance: user.creditBalance,
      botCount: user._count?.bots ?? 0,
      createdAt: user.createdAt.toISOString(),
    };
  }

  static serializeBot(bot: BotRecord) {
    return {
      id: bot.id,
      owner: bot.owner,
      ownerId: bot.userId,
      discordUserId: bot.discordUserId,
      discordUsername: bot.discordUsername,
      discordDisplayName: bot.discordDisplayName,
      guildId: bot.guildId,
      channelId: bot.discordChannelId,
      status: bot.status,
      notificationMethod: bot.preferredNotificationMethod,
      joinMessageTemplate: bot.joinMessageTemplate,
      expiresAt: bot.expiresAt?.toISOString() ?? null,
      autoRenew: bot.autoRenew,
      isActive: bot.isActive,
      notes: bot.notes,
      createdAt: bot.createdAt.toISOString(),
      actions: (bot.actions ?? []).map((action) => ({
        kind: action.kind,
        enabled: action.enabled,
      })),
      ownerIsSystem: Boolean(bot.user?.isSystem),
    };
  }

  static serializeBotDetail(bot: BotRecord) {
    return {
      ...this.serializeBot(bot),
      discordToken: TokenCrypto.mask(bot.discordToken) ?? "",
      telegramBotToken: TokenCrypto.mask(bot.telegramBotToken),
      telegramChatId: bot.telegramChatId,
      hasDiscordToken: Boolean(bot.discordToken?.trim()),
      hasTelegramBotToken: Boolean(bot.telegramBotToken?.trim()),
    };
  }

  static serializeLog(log: LogRecord) {
    return {
      id: log.id,
      level: log.level,
      message: log.message,
      botId: log.botId,
      userId: log.userId,
      owner: log.user?.name ?? null,
      createdAt: log.createdAt.toISOString(),
    };
  }
}
