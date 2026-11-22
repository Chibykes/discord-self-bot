import "server-only";

import { TokenCrypto } from "@/server/lib/token-crypto";
import { ActionKind, BotStatus, LogLevel } from "@/generated/prisma/enums";
import Discord from "@/server/lib/discord";
import prisma from "@/server/lib/prisma";
import { softFriendConfig } from "@/server/lib/actions/parse";
import type { Config } from "@/server/types";
import { AppLogger } from "@/server/utils/logger";

type LiveBot = {
  id: number;
  owner: string;
  userId: string | null;
  discordToken: string;
  discordChannelId: string | null;
  guildId: string | null;
  telegramBotToken: string | null;
  telegramChatId: string | null;
  preferredNotificationMethod: string;
  joinMessageTemplate: string;
  expiresAt: Date | null;
};

const globalRuntime = globalThis as unknown as {
  discordClients?: Map<number, Discord>;
  discordStarts?: Map<number, Promise<void>>;
};

const CLIENTS = globalRuntime.discordClients ?? new Map<number, Discord>();
const STARTS = globalRuntime.discordStarts ?? new Map<number, Promise<void>>();
globalRuntime.discordClients = CLIENTS;
globalRuntime.discordStarts = STARTS;

function withOpenedSecrets(bot: LiveBot): LiveBot {
  return {
    ...bot,
    discordToken: TokenCrypto.open(bot.discordToken),
    telegramBotToken: bot.telegramBotToken
      ? TokenCrypto.open(bot.telegramBotToken)
      : null,
  };
}

async function toConfig(bot: LiveBot): Promise<Config> {
  const opened = withOpenedSecrets(bot);
  const actions = await prisma.botAction.findMany({
    where: { botId: opened.id },
  });

  const joinAction = actions.find(
    (action) => action.kind === ActionKind.join_notification,
  );
  const friendAction = actions.find(
    (action) => action.kind === ActionKind.friend_welcome,
  );

  const friendWelcomeMessage = friendAction?.enabled
    ? softFriendConfig(friendAction.config).message || null
    : null;

  return {
    ID: opened.id,
    OWNER: opened.owner,
    DISCORD_TOKEN: opened.discordToken,
    DISCORD_CHANNEL_ID: opened.discordChannelId ?? "",
    ...(opened.guildId ? { GUILD_ID: opened.guildId } : {}),
    TELEGRAM_BOT_TOKEN: opened.telegramBotToken,
    TELEGRAM_CHAT_ID: opened.telegramChatId,
    PREFERRED_NOTIFICATION_METHOD:
      opened.preferredNotificationMethod === "telegram" ? "telegram" : "discord",
    JOIN_MESSAGE_TEMPLATE:
      opened.joinMessageTemplate === "legacy" ? "legacy" : "standard",
    EXPIRES_AT: opened.expiresAt?.toISOString() ?? null,
    FRIEND_WELCOME_MESSAGE: friendWelcomeMessage,
    ENABLED_ACTIONS: {
      join_notification: Boolean(joinAction?.enabled),
      friend_welcome: Boolean(friendAction?.enabled),
    },
  };
}

function loginError(error: unknown, token: string) {
  const message =
    error instanceof Error ? error.message : "Discord login failed";
  const plain = TokenCrypto.isEncrypted(token)
    ? TokenCrypto.open(token)
    : token;
  return plain ? message.replaceAll(plain, "[redacted]") : message;
}

export class BotRuntime {
  static isConnected(id: number) {
    return CLIENTS.get(id)?.isConnected ?? false;
  }

  static async start(bot: LiveBot) {
    if (process.env.RUN_DISCORD_RUNTIME === "0") {
      throw new Error(
        "Discord runtime disabled on this instance (RUN_DISCORD_RUNTIME=0)",
      );
    }

    const pending = STARTS.get(bot.id);
    if (pending) return pending;

    const work = this.connect(bot).finally(() => {
      STARTS.delete(bot.id);
    });
    STARTS.set(bot.id, work);
    return work;
  }

  static async stop(id: number) {
    const pending = STARTS.get(id);
    if (pending) await pending.catch(() => undefined);

    const client = CLIENTS.get(id);
    if (!client) return;
    CLIENTS.delete(id);
    await client.destroy();
  }

  static async resume() {
    const bots = await prisma.bot.findMany({
      where: { status: BotStatus.running, isActive: true },
    });

    for (const bot of bots) {
      if (this.isConnected(bot.id)) continue;
      try {
        await this.start(bot);
      } catch (error) {
        await prisma.bot.update({
          where: { id: bot.id },
          data: { status: BotStatus.stopped, isActive: false },
        });
        await prisma.activityLog.create({
          data: {
            level: LogLevel.error,
            message: `Bot #${bot.id} failed to resume: ${loginError(
              error,
              bot.discordToken
            )}`,
            botId: bot.id,
            ...(bot.userId ? { userId: bot.userId } : {}),
          },
        });
      }
    }
  }

  private static async connect(bot: LiveBot) {
    const discordToken = TokenCrypto.open(bot.discordToken).trim();
    if (!discordToken) {
      throw new Error("Discord token is required");
    }

    const existing = CLIENTS.get(bot.id);
    if (existing?.isConnected) return;

    if (existing) {
      CLIENTS.delete(bot.id);
      await existing.destroy().catch(() => undefined);
    }

    const client = new Discord(await toConfig(bot), {
      onDisconnect: (reason) => {
        void this.markDropped(bot.id, reason);
      },
      onActivity: (level, message) => this.writeActivity(bot, level, message),
      onProvisioned: async ({ guildId }) => {
        await prisma.bot.update({
          where: { id: bot.id },
          data: {
            guildId,
            discordChannelId: null,
          },
        });
        await this.writeActivity(
          bot,
          "info",
          `notification guild ready guild=${guildId}`,
        );
      },
    });

    try {
      await client.initialize();
      const identity = client.identity();
      if (!identity) {
        throw new Error("Discord user identity missing after login");
      }
      await prisma.bot.update({
        where: { id: bot.id },
        data: {
          discordUserId: identity.userId,
          discordUsername: identity.username,
          discordDisplayName: identity.displayName,
        },
      });
      CLIENTS.set(bot.id, client);
    } catch (error) {
      if (!CLIENTS.has(bot.id)) await client.destroy().catch(() => undefined);
      throw new Error(loginError(error, bot.discordToken));
    }
  }

  private static async writeActivity(
    bot: LiveBot,
    level: "info" | "warn" | "error",
    message: string
  ) {
    try {
      await prisma.activityLog.create({
        data: {
          level: level as LogLevel,
          message: `Bot #${bot.id} ${message}`,
          botId: bot.id,
          ...(bot.userId ? { userId: bot.userId } : {}),
        },
      });
    } catch (error) {
      AppLogger.error("Failed to write Discord activity log", {
        error,
        botId: bot.id,
      });
    }
  }

  private static async markDropped(id: number, reason: string) {
    const client = CLIENTS.get(id);
    if (client) {
      CLIENTS.delete(id);
      await client.destroy().catch(() => undefined);
    }

    const bot = await prisma.bot.findUnique({ where: { id } });
    if (!bot || bot.status !== BotStatus.running) return;

    await prisma.bot.update({
      where: { id },
      data: { status: BotStatus.stopped, isActive: false },
    });
    await prisma.activityLog.create({
      data: {
        level: LogLevel.error,
        message: `Bot #${id} dropped: ${reason}`,
        botId: id,
        ...(bot.userId ? { userId: bot.userId } : {}),
      },
    });
  }
}
