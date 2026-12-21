import "server-only";

import { BotStatus, LogLevel } from "@/generated/prisma/enums";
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
import { BotService } from "@/server/services/bots";
import { GeneralUtils } from "@/server/utils";

const logInclude = { user: { select: { name: true } } } as const;
const userInclude = { _count: { select: { bots: true } } } as const;
const adminActor = { role: "admin" } as const;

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
    const [users, disabledUsers, bots, running, stopped, disabled, expired, logs] =
      await Promise.all([
        prisma.user.count({ where: { isSystem: false } }),
        prisma.user.count({ where: { disabled: true, isSystem: false } }),
        prisma.bot.count(),
        prisma.bot.count({ where: { status: BotStatus.running } }),
        prisma.bot.count({ where: { status: BotStatus.stopped } }),
        prisma.bot.count({ where: { status: BotStatus.disabled } }),
        prisma.bot.count({ where: { status: BotStatus.expired } }),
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
      expiredBots: expired,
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
                { id: { contains: q, mode: "insensitive" as const } },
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

    if (disabled === true) {
      const live = await prisma.bot.findMany({
        where: {
          userId: id,
          status: { in: [BotStatus.running, BotStatus.queued] },
        },
        select: { id: true },
      });
      await Promise.all(live.map((bot) => BotRuntime.stop(bot.id)));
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

  static listBots(query: ListBotsQuery): Promise<AdminBot[]> {
    return BotService.list(adminActor, query);
  }

  static getBot(id: number): Promise<AdminBotDetail> {
    return BotService.get(adminActor, id);
  }

  static createBot(input: CreateBotInput) {
    return BotService.create(adminActor, input);
  }

  static updateBot(id: number, input: UpdateBotInput) {
    return BotService.update(adminActor, id, input);
  }

  static setBotStatus(id: number, status: string) {
    return BotService.setStatus(adminActor, id, status);
  }

  static restartBot(id: number) {
    return BotService.restart(adminActor, id);
  }

  static async deleteBot(id: number): Promise<void> {
    if (!Number.isInteger(id)) {
      throw new AdminServiceError(400, "Bot id is invalid");
    }
    const bot = await prisma.bot.findUnique({ where: { id } });
    if (!bot) throw new AdminServiceError(404, "Bot not found");

    await BotRuntime.stop(id);
    await prisma.bot.delete({ where: { id } });
    await this.writeLog({
      level: LogLevel.warn,
      message: `Bot #${id} deleted`,
      ...(bot.userId ? { userId: bot.userId } : {}),
    });
  }

  static listLogs(query: ListLogsQuery): Promise<AdminLog[]> {
    return BotService.listLogs(adminActor, query);
  }

  static async clearLogs(botId?: number): Promise<{ deleted: number }> {
    if (botId !== undefined && (!Number.isInteger(botId) || botId <= 0)) {
      throw new AdminServiceError(400, "Bot id is invalid");
    }
    const { count } = await prisma.activityLog.deleteMany({
      where: botId !== undefined ? { botId } : {},
    });
    return { deleted: count };
  }
}
