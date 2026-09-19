import "server-only";

import {
  BotStatus,
  JoinMessageTemplate,
  LogLevel,
  NotificationMethod,
} from "@/generated/prisma/enums";
import prisma from "@/server/lib/prisma";
import { TokenCrypto } from "@/server/lib/token-crypto";
import { BillingService } from "@/server/services/billing";
import { BotRuntime } from "@/server/services/bot-runtime";
import { SystemUser } from "@/server/services/system-user";
import {
  AdminServiceError,
  type AdminBot,
  type AdminBotDetail,
  type AdminLog,
  type CreateBotInput,
  type ListBotsQuery,
  type ListLogsQuery,
  type UpdateBotInput,
  type WriteLogInput,
} from "@/server/types";
import { AdminUtils } from "@/server/utils/admin";

export type BotActor = { role: "admin" } | { role: "user"; userId: string };

const logInclude = { user: { select: { name: true } } } as const;

const userHalt = new Set<string>([BotStatus.running, BotStatus.stopped]);
const NOTES_MAX = 500;

export class BotService {
  private static async writeLog(input: WriteLogInput) {
    await prisma.activityLog.create({
      data: {
        level: input.level,
        message: input.message,
        ...(input.botId !== undefined ? { botId: input.botId } : {}),
        ...(input.userId !== undefined ? { userId: input.userId } : {}),
      },
    });
  }

  private static async requireMutable(actor: BotActor) {
    if (actor.role === "admin") return;
    const user = await prisma.user.findUnique({ where: { id: actor.userId } });
    if (!user || user.disabled || user.isSystem) {
      throw new AdminServiceError(403, "Account cannot manage bots");
    }
  }

  private static notes(value: string | undefined) {
    if (value === undefined) return undefined;
    const notes = value.trim();
    if (notes.length > NOTES_MAX) {
      throw new AdminServiceError(400, `notes is too long (max ${NOTES_MAX})`);
    }
    return notes || null;
  }

  private static owned(actor: BotActor) {
    return actor.role === "user" ? { userId: actor.userId } : {};
  }

  private static async requireBot(actor: BotActor, id: number) {
    if (!Number.isInteger(id)) {
      throw new AdminServiceError(400, "Bot id is invalid");
    }
    const bot = await prisma.bot.findFirst({
      where: { id, ...this.owned(actor) },
      include: { user: true },
    });
    if (!bot) throw new AdminServiceError(404, "Bot not found");
    return bot;
  }

  private static assertNotExpired(expiresAt: Date | null) {
    if (expiresAt && expiresAt.getTime() <= Date.now()) {
      throw new AdminServiceError(402, "Bot subscription expired");
    }
  }

  static async list(
    actor: BotActor,
    query: ListBotsQuery
  ): Promise<AdminBot[]> {
    const q = query.q?.trim() ?? "";
    const status = query.status?.trim() ?? "";
    const where = {
      ...this.owned(actor),
      ...(status && status in BotStatus ? { status: status as BotStatus } : {}),
      ...(q
        ? {
            OR: [
              { owner: { contains: q, mode: "insensitive" as const } },
              { guildId: { contains: q } },
              { discordUserId: { contains: q } },
              {
                discordUsername: { contains: q, mode: "insensitive" as const },
              },
              {
                discordDisplayName: {
                  contains: q,
                  mode: "insensitive" as const,
                },
              },
              { notes: { contains: q, mode: "insensitive" as const } },
              ...(Number.isInteger(Number(q)) && Number(q) > 0
                ? [{ id: Number(q) }]
                : []),
            ],
          }
        : {}),
    };
    const bots = await prisma.bot.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: query.limit ?? 50,
    });
    return bots.map((bot) => AdminUtils.serializeBot(bot));
  }

  static async get(actor: BotActor, id: number): Promise<AdminBotDetail> {
    const bot = await this.requireBot(actor, id);
    return AdminUtils.serializeBotDetail(bot);
  }

  static async create(
    actor: BotActor,
    input: CreateBotInput
  ): Promise<AdminBot> {
    await this.requireMutable(actor);
    const userId =
      actor.role === "user" ? actor.userId : input.userId?.trim() ?? "";
    const discordToken = input.discordToken.trim();
    const discordChannelId = input.channelId?.trim() ?? "";
    const guildId = input.guildId?.trim() ?? "";
    const method = input.notificationMethod?.trim() ?? "";

    if (!discordToken) {
      throw new AdminServiceError(400, "discordToken is required");
    }
    if (!method || !(method in NotificationMethod)) {
      throw new AdminServiceError(400, "notificationMethod is required");
    }

    const user = userId
      ? await prisma.user.findUnique({ where: { id: userId } })
      : await SystemUser.ensure();
    if (!user) throw new AdminServiceError(404, "User not found");
    if (user.disabled) {
      throw new AdminServiceError(
        409,
        "Cannot create a bot for a disabled user"
      );
    }
    if (actor.role === "user" && user.id !== actor.userId) {
      throw new AdminServiceError(403, "Cannot create a bot for another user");
    }

    let expiresAt: Date;
    let periods: number | null = null;

    if (actor.role === "user") {
      periods = BillingService.parsePeriods(input.periods);
      const price = await BillingService.getBotPrice();
      expiresAt = BillingService.expiresAtFromPeriods(
        periods,
        price.periodDays
      );
    } else {
      if (!input.expiresAt?.trim()) {
        throw new AdminServiceError(400, "expiresAt is required");
      }
      expiresAt = new Date(input.expiresAt);
      if (Number.isNaN(expiresAt.getTime())) {
        throw new AdminServiceError(400, "expiresAt is invalid");
      }
    }

    const telegramBotToken = input.telegramBotToken?.trim() ?? "";
    const telegramChatId = input.telegramChatId?.trim() ?? "";
    if (
      method === NotificationMethod.telegram &&
      (!telegramBotToken || !telegramChatId)
    ) {
      throw new AdminServiceError(
        400,
        "telegramBotToken and telegramChatId are required"
      );
    }

    const autoRenew =
      typeof input.autoRenew === "boolean" ? input.autoRenew : true;
    const notes = this.notes(input.notes);
    const joinMessageTemplate =
      input.joinMessageTemplate?.trim() || JoinMessageTemplate.standard;
    if (!(joinMessageTemplate in JoinMessageTemplate)) {
      throw new AdminServiceError(400, "joinMessageTemplate is invalid");
    }

    const bot = await prisma.$transaction(async (tx) => {
      const created = await tx.bot.create({
        data: {
          owner: user.name,
          userId: user.id,
          discordToken: TokenCrypto.seal(discordToken),
          preferredNotificationMethod: method as NotificationMethod,
          joinMessageTemplate: joinMessageTemplate as JoinMessageTemplate,
          status: BotStatus.stopped,
          isActive: false,
          expiresAt,
          autoRenew,
          ...(notes ? { notes } : {}),
          ...(discordChannelId ? { discordChannelId } : {}),
          ...(guildId ? { guildId } : {}),
          ...(telegramBotToken
            ? { telegramBotToken: TokenCrypto.seal(telegramBotToken) }
            : {}),
          ...(telegramChatId ? { telegramChatId } : {}),
        },
      });

      if (actor.role === "user" && periods !== null) {
        await BillingService.chargeBotCreate(user.id, created.id, periods, tx);
      }

      return created;
    });

    await this.writeLog({
      level: LogLevel.info,
      message:
        actor.role === "user" && periods !== null
          ? `Bot #${bot.id} created for ${user.name} (${periods} period(s))`
          : `Bot #${bot.id} created for ${user.name}`,
      botId: bot.id,
      userId: user.id,
    });

    try {
      await BotRuntime.start(bot);
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "Discord login failed";
      await this.writeLog({
        level: LogLevel.error,
        message: `Bot #${bot.id} created, but Discord login failed: ${message}`,
        botId: bot.id,
        userId: user.id,
      });
      throw new AdminServiceError(
        502,
        `Bot #${bot.id} created, but Discord login failed: ${message}`
      );
    }

    const started = await prisma.bot.update({
      where: { id: bot.id },
      data: { status: BotStatus.running, isActive: true },
    });

    await this.writeLog({
      level: LogLevel.info,
      message: `Bot #${bot.id} connected`,
      botId: bot.id,
      userId: user.id,
    });

    return AdminUtils.serializeBot(started);
  }

  static async update(
    actor: BotActor,
    id: number,
    input: UpdateBotInput
  ): Promise<AdminBotDetail> {
    await this.requireMutable(actor);
    const existing = await this.requireBot(actor, id);
    if (actor.role === "user" && existing.status === BotStatus.disabled) {
      throw new AdminServiceError(403, "Bot is disabled");
    }
    if (actor.role === "user" && existing.status === BotStatus.expired) {
      throw new AdminServiceError(
        402,
        "Bot subscription expired — renew to continue"
      );
    }

    const method =
      input.notificationMethod?.trim() || existing.preferredNotificationMethod;
    if (!(method in NotificationMethod)) {
      throw new AdminServiceError(400, "notificationMethod is invalid");
    }

    const guildId =
      input.guildId !== undefined
        ? input.guildId.trim()
        : existing.guildId ?? "";
    const discordChannelId =
      input.channelId !== undefined
        ? input.channelId.trim()
        : existing.discordChannelId ?? "";
    // Empty guild+channel OK — Discord notify can auto-create "{Display Name} Server".

    let expiresAt = existing.expiresAt;
    let clearExpired = false;
    if (actor.role === "admin" && input.expiresAt !== undefined) {
      const expiresRaw = input.expiresAt.trim();
      if (!expiresRaw) {
        throw new AdminServiceError(400, "expiresAt is required");
      }
      expiresAt = new Date(expiresRaw);
      if (Number.isNaN(expiresAt.getTime())) {
        throw new AdminServiceError(400, "expiresAt is invalid");
      }
      clearExpired =
        existing.status === BotStatus.expired &&
        expiresAt.getTime() > Date.now();
    } else if (actor.role === "user" && input.expiresAt !== undefined) {
      throw new AdminServiceError(
        403,
        "Users cannot change expiresAt; use renew"
      );
    }

    let owner = existing.owner;
    let userId = existing.userId;
    if (actor.role === "admin" && input.userId !== undefined) {
      const nextUserId = input.userId.trim();
      const user = nextUserId
        ? await prisma.user.findUnique({ where: { id: nextUserId } })
        : await SystemUser.ensure();
      if (!user) throw new AdminServiceError(404, "User not found");
      if (user.disabled) {
        throw new AdminServiceError(409, "Cannot assign a disabled user");
      }
      owner = user.name;
      userId = user.id;
    }

    const telegramBotToken =
      input.telegramBotToken !== undefined
        ? input.telegramBotToken.trim()
        : existing.telegramBotToken ?? "";
    const telegramChatId =
      input.telegramChatId !== undefined
        ? input.telegramChatId.trim()
        : existing.telegramChatId ?? "";
    if (
      method === NotificationMethod.telegram &&
      (!telegramBotToken || !telegramChatId)
    ) {
      throw new AdminServiceError(
        400,
        "telegramBotToken and telegramChatId are required"
      );
    }

    const discordToken = input.discordToken?.trim() ?? "";
    const notes = this.notes(input.notes);
    const joinMessageTemplate =
      input.joinMessageTemplate !== undefined
        ? input.joinMessageTemplate.trim() || JoinMessageTemplate.standard
        : existing.joinMessageTemplate;
    if (!(joinMessageTemplate in JoinMessageTemplate)) {
      throw new AdminServiceError(400, "joinMessageTemplate is invalid");
    }

    const configChanged =
      actor.role === "admin" ||
      discordToken.length > 0 ||
      input.channelId !== undefined ||
      input.guildId !== undefined ||
      input.notificationMethod !== undefined ||
      input.joinMessageTemplate !== undefined ||
      input.telegramBotToken !== undefined ||
      input.telegramChatId !== undefined;

    const bot = await prisma.bot.update({
      where: { id },
      data: {
        owner,
        userId,
        preferredNotificationMethod: method as NotificationMethod,
        joinMessageTemplate: joinMessageTemplate as JoinMessageTemplate,
        expiresAt,
        guildId: guildId || null,
        discordChannelId: discordChannelId || null,
        ...(clearExpired
          ? { status: BotStatus.stopped, isActive: false }
          : {}),
        ...(typeof input.autoRenew === "boolean"
          ? { autoRenew: input.autoRenew }
          : {}),
        ...(notes !== undefined ? { notes } : {}),
        ...(discordToken ? { discordToken: TokenCrypto.seal(discordToken) } : {}),
        ...(input.telegramBotToken !== undefined
          ? {
              telegramBotToken: telegramBotToken
                ? TokenCrypto.seal(telegramBotToken)
                : null,
            }
          : {}),
        ...(input.telegramChatId !== undefined
          ? { telegramChatId: telegramChatId || null }
          : {}),
      },
    });

    await this.writeLog({
      level: LogLevel.info,
      message: `Bot #${id} updated`,
      botId: id,
      ...(userId ? { userId } : {}),
    });

    if (existing.status === BotStatus.running && configChanged) {
      await BotRuntime.stop(id);
      try {
        await BotRuntime.start(bot);
      } catch (error) {
        await prisma.bot.update({
          where: { id },
          data: { status: BotStatus.stopped, isActive: false },
        });
        const reason =
          error instanceof Error ? error.message : "Discord login failed";
        await this.writeLog({
          level: LogLevel.error,
          message: `Bot #${id} updated, but reconnect failed: ${reason}`,
          botId: id,
          ...(userId ? { userId } : {}),
        });
        throw new AdminServiceError(
          502,
          `Saved, but Discord reconnect failed: ${reason}`
        );
      }
    }

    return AdminUtils.serializeBotDetail(bot);
  }

  static async renew(actor: BotActor, id: number): Promise<AdminBotDetail> {
    await this.requireMutable(actor);
    const bot = await this.requireBot(actor, id);
    if (actor.role === "user" && bot.status === BotStatus.disabled) {
      throw new AdminServiceError(403, "Bot is disabled");
    }
    if (!bot.userId) {
      throw new AdminServiceError(400, "Bot has no owner to charge");
    }
    if (actor.role === "user" && bot.userId !== actor.userId) {
      throw new AdminServiceError(403, "Cannot renew another user's bot");
    }

    await BillingService.tryRenew(bot);

    if (bot.status === BotStatus.expired) {
      await prisma.bot.update({
        where: { id },
        data: { status: BotStatus.stopped, isActive: false },
      });
    }

    await this.writeLog({
      level: LogLevel.info,
      message: `Bot #${id} renewed`,
      botId: id,
      userId: bot.userId,
    });

    const fresh = await this.requireBot(actor, id);
    return AdminUtils.serializeBotDetail(fresh);
  }

  static async setStatus(
    actor: BotActor,
    id: number,
    status: string,
    message?: string
  ): Promise<AdminBot> {
    await this.requireMutable(actor);
    if (!Number.isInteger(id) || !(status in BotStatus)) {
      throw new AdminServiceError(400, "Bot id or status is invalid");
    }
    if (
      actor.role === "user" &&
      !userHalt.has(status) &&
      status !== BotStatus.running
    ) {
      throw new AdminServiceError(403, "Cannot disable a bot");
    }

    const bot = await this.requireBot(actor, id);
    const next = status as BotStatus;
    if (actor.role === "user" && bot.status === BotStatus.disabled) {
      throw new AdminServiceError(403, "Bot is disabled");
    }
    if (actor.role === "user" && bot.status === BotStatus.expired) {
      throw new AdminServiceError(
        402,
        "Bot subscription expired — renew to continue"
      );
    }
    if (next === BotStatus.running && bot.user?.disabled) {
      throw new AdminServiceError(409, "Owner is disabled");
    }
    if (next === BotStatus.running && bot.status === BotStatus.disabled) {
      throw new AdminServiceError(409, "Bot is disabled");
    }
    if (next === BotStatus.running) {
      this.assertNotExpired(bot.expiresAt);
    }

    if (next === BotStatus.running) {
      try {
        await BotRuntime.start(bot);
      } catch (error) {
        console.error(error);
        const reason =
          error instanceof Error ? error.message : "Discord login failed";
        await this.writeLog({
          level: LogLevel.error,
          message: `Bot #${id} failed to connect: ${reason}`,
          botId: id,
          ...(bot.userId ? { userId: bot.userId } : {}),
        });
        throw new AdminServiceError(502, reason);
      }
    } else {
      await BotRuntime.stop(id);
    }

    const updated = await prisma.bot.update({
      where: { id },
      data: {
        status: next,
        isActive: next === BotStatus.running,
      },
    });

    await this.writeLog({
      level: next === BotStatus.disabled ? LogLevel.warn : LogLevel.info,
      message:
        message ??
        (next === BotStatus.running
          ? `Bot #${id} connected`
          : `Bot #${id} marked ${next}`),
      botId: id,
      ...(bot.userId ? { userId: bot.userId } : {}),
    });

    return AdminUtils.serializeBot(updated);
  }

  static async listLogs(
    actor: BotActor,
    query: ListLogsQuery
  ): Promise<AdminLog[]> {
    const q = query.q?.trim() ?? "";
    const level = query.level?.trim() ?? "";
    const botId =
      query.botId !== undefined &&
      Number.isInteger(query.botId) &&
      query.botId > 0
        ? query.botId
        : undefined;
    if (actor.role === "user" && botId) {
      await this.requireBot(actor, botId);
    }

    const where = {
      ...(level && level in LogLevel ? { level: level as LogLevel } : {}),
      ...(botId ? { botId } : {}),
      ...(actor.role === "user"
        ? { bot: { userId: actor.userId } }
        : query.userId
        ? { userId: query.userId }
        : {}),
      ...(q
        ? {
            OR: [
              { message: { contains: q, mode: "insensitive" as const } },
              { user: { name: { contains: q, mode: "insensitive" as const } } },
            ],
          }
        : {}),
    };
    const logs = await prisma.activityLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: query.limit ?? 100,
      include: logInclude,
    });
    return logs.map((log) => AdminUtils.serializeLog(log));
  }
}
