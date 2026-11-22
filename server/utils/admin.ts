import "server-only";

import { ExtraToolKind } from "@/generated/prisma/enums";
import { TokenCrypto } from "@/server/lib/token-crypto";
import type { BotRecord, LogRecord, UserRecord } from "@/server/types";

const KIND_SET = new Set<string>(Object.values(ExtraToolKind));

export const botExtraToolsInclude = {
  extraToolAttachments: {
    select: {
      enabled: true,
      extraTool: { select: { kind: true, enabled: true } },
    },
  },
} as const;

function serializeExtraTools(bot: BotRecord) {
  const seen = new Set<string>();
  const tools: Array<{ kind: ExtraToolKind; enabled: boolean }> = [];
  for (const row of bot.extraToolAttachments ?? []) {
    const kind = row.extraTool?.kind;
    if (!kind || !KIND_SET.has(kind) || seen.has(kind)) continue;
    seen.add(kind);
    tools.push({
      kind: kind as ExtraToolKind,
      enabled: Boolean(row.enabled && row.extraTool.enabled),
    });
  }
  return tools;
}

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
      extraTools: serializeExtraTools(bot),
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
