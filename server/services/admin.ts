import "server-only";

import { BotStatus, LogLevel, NotificationMethod } from "@/generated/prisma/enums";
import prisma from "@/server/lib/prisma";
import {
  AdminServiceError,
  type AdminBot,
  type AdminBotDetail,
  type AdminLog,
  type AdminOverview,
  type AdminUser,
  type CreateBotInput,
  type CreateUserInput,
  type ListBotsQuery,
  type ListLogsQuery,
  type ListQuery,
  type UpdateBotInput,
  type UpdateUserInput,
  type WriteLogInput,
} from "@/server/types";
import { AdminUtils } from "@/server/utils/admin";
import { BotRuntime } from "@/server/services/bot-runtime";
import { SystemUser } from "@/server/services/system-user";
import { GeneralUtils } from "@/server/utils";

const logInclude = { user: { select: { name: true } } } as const;
const userInclude = { _count: { select: { bots: true } } } as const;

export class AdminService {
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

  private static requireEmail(email: string) {
    const normalized = email.trim().toLowerCase();
    if (!GeneralUtils.isEmail(normalized)) {
      throw new AdminServiceError(400, "Email is invalid");
    }
    return normalized;
  }

  static async overview(): Promise<AdminOverview> {
    const [users, disabledUsers, bots, running, stopped, disabled, logs] =
      await Promise.all([
        prisma.user.count({ where: { isSystem: false } }),
        prisma.user.count({ where: { disabled: true, isSystem: false } }),
        prisma.bot.count(),
        prisma.bot.count({ where: { status: BotStatus.running } }),
        prisma.bot.count({ where: { status: BotStatus.stopped } }),
        prisma.bot.count({ where: { status: BotStatus.disabled } }),
        prisma.activityLog.findMany({
          orderBy: { createdAt: "desc" },
          take: 8,
          include: logInclude,
        }),
      ]);

    return {
      users,
      disabledUsers,
      bots,
      runningBots: running,
      stoppedBots: stopped,
      disabledBots: disabled,
      recentLogs: logs.map((log) => AdminUtils.serializeLog(log)),
    };
  }

  static async listUsers(query: ListQuery): Promise<AdminUser[]> {
    const q = query.q?.trim() ?? "";
    const users = await prisma.user.findMany({
      where: {
        isSystem: false,
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" as const } },
                { email: { contains: q, mode: "insensitive" as const } },
              ],
            }
          : {}),
      },
      orderBy: { createdAt: "desc" },
      take: query.limit ?? 50,
      include: userInclude,
    });
    return users.map((user) => AdminUtils.serializeUser(user));
  }

  static async createUser(input: CreateUserInput): Promise<AdminUser> {
    const name = input.name.trim();
    if (!name) {
      throw new AdminServiceError(400, "Name and a valid email are required");
    }
    const email = this.requireEmail(input.email);
    const clerkId = input.clerkId?.trim();

    try {
      const user = await prisma.user.create({
        data: {
          name,
          email,
          ...(clerkId ? { clerkId } : {}),
        },
        include: userInclude,
      });
      await this.writeLog({
        level: LogLevel.info,
        message: `User ${user.name} created`,
        userId: user.id,
      });
      return AdminUtils.serializeUser(user);
    } catch (error) {
      if (AdminUtils.isUniqueConstraintError(error)) {
        throw new AdminServiceError(409, "Email or Clerk id already exists");
      }
      throw error;
    }
  }

  static async updateUser(id: string, input: UpdateUserInput): Promise<AdminUser> {
    if (!id) throw new AdminServiceError(400, "User id is required");

    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) throw new AdminServiceError(404, "User not found");
    if (existing.isSystem) {
      throw new AdminServiceError(409, "System user cannot be changed");
    }

    const name = input.name === undefined ? undefined : input.name.trim();
    const email =
      input.email === undefined ? undefined : this.requireEmail(input.email);
    const disabled = input.disabled;

    if (name !== undefined && !name) {
      throw new AdminServiceError(400, "Name cannot be empty");
    }

    try {
      const user = await prisma.$transaction(async (tx) => {
        const updated = await tx.user.update({
          where: { id },
          data: {
            ...(name !== undefined ? { name } : {}),
            ...(email !== undefined ? { email } : {}),
            ...(disabled !== undefined ? { disabled } : {}),
          },
          include: userInclude,
        });

        if (name !== undefined) {
          await tx.bot.updateMany({
            where: { userId: id },
            data: { owner: name },
          });
        }

        if (disabled === true) {
          await tx.bot.updateMany({
            where: { userId: id, status: { not: BotStatus.disabled } },
            data: { status: BotStatus.disabled, isActive: false },
          });
        }

        if (disabled === false) {
          await tx.bot.updateMany({
            where: { userId: id, status: BotStatus.disabled },
            data: { status: BotStatus.stopped, isActive: false },
          });
        }

        return updated;
      });

      if (disabled === true) {
        await this.writeLog({
          level: LogLevel.warn,
          message: `User ${user.name} disabled — bots taken off the wire`,
          userId: user.id,
        });
      } else if (disabled === false) {
        await this.writeLog({
          level: LogLevel.info,
          message: `User ${user.name} enabled`,
          userId: user.id,
        });
      }

      return AdminUtils.serializeUser(user);
    } catch (error) {
      if (error instanceof AdminServiceError) throw error;
      if (AdminUtils.isUniqueConstraintError(error)) {
        throw new AdminServiceError(409, "Email already exists");
      }
      throw error;
    }
  }

  static async listBots(query: ListBotsQuery): Promise<AdminBot[]> {
    const q = query.q?.trim() ?? "";
    const status = query.status?.trim() ?? "";
    const where = {
      ...(status && status in BotStatus ? { status: status as BotStatus } : {}),
      ...(q
        ? {
            OR: [
              { owner: { contains: q, mode: "insensitive" as const } },
              { guildId: { contains: q } },
              { discordUserId: { contains: q } },
              { discordUsername: { contains: q, mode: "insensitive" as const } },
              { discordDisplayName: { contains: q, mode: "insensitive" as const } },
              ...(Number.isInteger(Number(q)) ? [{ id: Number(q) }] : []),
            ],
          }
        : {}),
    };
    const bots = await prisma.bot.findMany({
      ...(Object.keys(where).length > 0 ? { where } : {}),
      orderBy: { createdAt: "desc" },
      take: query.limit ?? 50,
    });
    return bots.map((bot) => AdminUtils.serializeBot(bot));
  }

  static async getBot(id: number): Promise<AdminBotDetail> {
    if (!Number.isInteger(id)) {
      throw new AdminServiceError(400, "Bot id is invalid");
    }
    const bot = await prisma.bot.findUnique({ where: { id } });
    if (!bot) throw new AdminServiceError(404, "Bot not found");
    return AdminUtils.serializeBotDetail(bot);
  }

  static async createBot(input: CreateBotInput): Promise<AdminBot> {
    const userId = input.userId?.trim() ?? "";
    const discordToken = input.discordToken.trim();
    const discordChannelId = input.channelId?.trim() ?? "";
    const guildId = input.guildId?.trim() ?? "";
    const method = input.notificationMethod?.trim() ?? "";

    if (!discordToken) {
      throw new AdminServiceError(400, "discordToken is required");
    }
    if (!discordChannelId && !guildId) {
      throw new AdminServiceError(400, "guildId or channelId is required");
    }
    if (!method || !(method in NotificationMethod)) {
      throw new AdminServiceError(400, "notificationMethod is required");
    }
    if (!input.expiresAt?.trim()) {
      throw new AdminServiceError(400, "expiresAt is required");
    }

    const user = userId
      ? await prisma.user.findUnique({ where: { id: userId } })
      : await SystemUser.ensure();
    if (!user) throw new AdminServiceError(404, "User not found");
    if (user.disabled) {
      throw new AdminServiceError(409, "Cannot create a bot for a disabled user");
    }

    const expiresAt = new Date(input.expiresAt);
    if (Number.isNaN(expiresAt.getTime())) {
      throw new AdminServiceError(400, "expiresAt is invalid");
    }

    const telegramBotToken = input.telegramBotToken?.trim() ?? "";
    const telegramChatId = input.telegramChatId?.trim() ?? "";

    const bot = await prisma.bot.create({
      data: {
        owner: user.name,
        userId: user.id,
        discordToken,
        preferredNotificationMethod: method as NotificationMethod,
        status: BotStatus.stopped,
        isActive: false,
        expiresAt,
        ...(discordChannelId ? { discordChannelId } : {}),
        ...(guildId ? { guildId } : {}),
        ...(telegramBotToken ? { telegramBotToken } : {}),
        ...(telegramChatId ? { telegramChatId } : {}),
      },
    });

    await this.writeLog({
      level: LogLevel.info,
      message: `Bot #${bot.id} created for ${user.name}`,
      botId: bot.id,
      userId: user.id,
    });

    try {
      await BotRuntime.start(bot);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Discord login failed";
      await this.writeLog({
        level: LogLevel.error,
        message: `Bot #${bot.id} created, but Discord login failed: ${message}`,
        botId: bot.id,
        userId: user.id,
      });
      throw new AdminServiceError(
        502,
        `Bot #${bot.id} created, but Discord login failed: ${message}`,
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

  static async updateBot(id: number, input: UpdateBotInput): Promise<AdminBotDetail> {
    if (!Number.isInteger(id)) {
      throw new AdminServiceError(400, "Bot id is invalid");
    }

    const existing = await prisma.bot.findUnique({ where: { id } });
    if (!existing) throw new AdminServiceError(404, "Bot not found");

    const method = input.notificationMethod?.trim() || existing.preferredNotificationMethod;
    if (!(method in NotificationMethod)) {
      throw new AdminServiceError(400, "notificationMethod is invalid");
    }

    const guildId =
      input.guildId !== undefined ? input.guildId.trim() : (existing.guildId ?? "");
    const discordChannelId =
      input.channelId !== undefined
        ? input.channelId.trim()
        : (existing.discordChannelId ?? "");
    if (!guildId && !discordChannelId) {
      throw new AdminServiceError(400, "guildId or channelId is required");
    }

    const expiresRaw = input.expiresAt?.trim() ?? "";
    if (!expiresRaw) {
      throw new AdminServiceError(400, "expiresAt is required");
    }
    const expiresAt = new Date(expiresRaw);
    if (Number.isNaN(expiresAt.getTime())) {
      throw new AdminServiceError(400, "expiresAt is invalid");
    }

    let owner = existing.owner;
    let userId = existing.userId;
    if (input.userId !== undefined) {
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

    const discordToken = input.discordToken?.trim() ?? "";

    const bot = await prisma.bot.update({
      where: { id },
      data: {
        owner,
        userId,
        preferredNotificationMethod: method as NotificationMethod,
        expiresAt,
        guildId: guildId || null,
        discordChannelId: discordChannelId || null,
        ...(discordToken ? { discordToken } : {}),
        ...(input.telegramBotToken !== undefined
          ? { telegramBotToken: input.telegramBotToken.trim() || null }
          : {}),
        ...(input.telegramChatId !== undefined
          ? { telegramChatId: input.telegramChatId.trim() || null }
          : {}),
      },
    });

    await this.writeLog({
      level: LogLevel.info,
      message: `Bot #${id} updated`,
      botId: id,
      ...(userId ? { userId } : {}),
    });

    return AdminUtils.serializeBotDetail(bot);
  }

  static async setBotStatus(id: number, status: string): Promise<AdminBot> {
    if (!Number.isInteger(id) || !(status in BotStatus)) {
      throw new AdminServiceError(400, "Bot id or status is invalid");
    }

    const bot = await prisma.bot.findUnique({
      where: { id },
      include: { user: true },
    });
    if (!bot) throw new AdminServiceError(404, "Bot not found");

    const next = status as BotStatus;
    if (next === BotStatus.running && bot.user?.disabled) {
      throw new AdminServiceError(409, "Owner is disabled");
    }
    if (next === BotStatus.running && bot.status === BotStatus.disabled) {
      throw new AdminServiceError(409, "Bot is disabled");
    }

    if (next === BotStatus.running) {
      try {
        await BotRuntime.start(bot);
      } catch (error) {
        const message = error instanceof Error ? error.message : "Discord login failed";
        await this.writeLog({
          level: LogLevel.error,
          message: `Bot #${id} failed to connect: ${message}`,
          botId: id,
          ...(bot.userId ? { userId: bot.userId } : {}),
        });
        throw new AdminServiceError(502, message);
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
        next === BotStatus.running
          ? `Bot #${id} connected`
          : `Bot #${id} marked ${next}`,
      botId: id,
      ...(bot.userId ? { userId: bot.userId } : {}),
    });

    return AdminUtils.serializeBot(updated);
  }

  static async deleteBot(id: number): Promise<void> {
    if (!Number.isInteger(id)) {
      throw new AdminServiceError(400, "Bot id is invalid");
    }
    const bot = await prisma.bot.findUnique({ where: { id } });
    if (!bot) throw new AdminServiceError(404, "Bot not found");

    await prisma.bot.delete({ where: { id } });
    await this.writeLog({
      level: LogLevel.warn,
      message: `Bot #${id} deleted`,
      ...(bot.userId ? { userId: bot.userId } : {}),
    });
  }

  static async listLogs(query: ListLogsQuery): Promise<AdminLog[]> {
    const q = query.q?.trim() ?? "";
    const level = query.level?.trim() ?? "";
    const where = {
      ...(level && level in LogLevel ? { level: level as LogLevel } : {}),
      ...(query.botId !== undefined && Number.isInteger(query.botId) && query.botId > 0
        ? { botId: query.botId }
        : {}),
      ...(query.userId ? { userId: query.userId } : {}),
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
      ...(Object.keys(where).length > 0 ? { where } : {}),
      orderBy: { createdAt: "desc" },
      take: query.limit ?? 100,
      include: logInclude,
    });
    return logs.map((log) => AdminUtils.serializeLog(log));
  }
}
