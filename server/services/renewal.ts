import "server-only";

import { BotStatus, LogLevel } from "@/generated/prisma/enums";
import prisma from "@/server/lib/prisma";
import { BillingService } from "@/server/services/billing";
import { BotRuntime } from "@/server/services/bot-runtime";
import { AdminServiceError } from "@/server/types";
import { AppLogger } from "@/server/utils/logger";

const RENEWAL_INTERVAL_MS = 5 * 60 * 1000;

const globalRenewal = globalThis as typeof globalThis & {
  __creditsRenewalTimer?: ReturnType<typeof setInterval>;
};

export class RenewalService {
  static start() {
    if (globalRenewal.__creditsRenewalTimer) return;
    globalRenewal.__creditsRenewalTimer = setInterval(() => {
      void this.runOnce().catch((error) => {
        AppLogger.error("Credits renewal tick failed", { error });
      });
    }, RENEWAL_INTERVAL_MS);
    AppLogger.info("Credits renewal job started", {
      intervalMs: RENEWAL_INTERVAL_MS,
    });
  }

  private static async markExpired(
    bot: { id: number; userId: string | null },
    message: string
  ) {
    await BotRuntime.stop(bot.id);
    await prisma.bot.update({
      where: { id: bot.id },
      data: { status: BotStatus.expired, isActive: false },
    });
    await prisma.activityLog.create({
      data: {
        level: LogLevel.warn,
        message,
        botId: bot.id,
        ...(bot.userId ? { userId: bot.userId } : {}),
      },
    });
  }

  static async runOnce() {
    const now = new Date();
    const due = await prisma.bot.findMany({
      where: {
        autoRenew: true,
        userId: { not: null },
        expiresAt: { lte: now },
        OR: [
          { isActive: true },
          {
            status: {
              in: [
                BotStatus.running,
                BotStatus.stopped,
                BotStatus.expired,
                BotStatus.queued,
              ],
            },
          },
        ],
        status: { not: BotStatus.disabled },
      },
      take: 50,
      orderBy: { expiresAt: "asc" },
    });

    for (const bot of due) {
      try {
        const result = await BillingService.tryRenew(bot);
        if (bot.status === BotStatus.expired) {
          await prisma.bot.update({
            where: { id: bot.id },
            data: { status: BotStatus.stopped, isActive: false },
          });
        }
        if (result.alreadyRenewed && result.creditsCharged === 0) {
          continue;
        }
        await prisma.activityLog.create({
          data: {
            level: LogLevel.info,
            message: `Bot #${bot.id} auto-renewed`,
            botId: bot.id,
            ...(bot.userId ? { userId: bot.userId } : {}),
          },
        });
      } catch (error) {
        const insufficient =
          error instanceof AdminServiceError && error.status === 402;
        AppLogger.warn("Bot auto-renew failed", {
          botId: bot.id,
          insufficient,
          error,
        });

        await this.markExpired(
          bot,
          insufficient
            ? `Bot #${bot.id} expired — insufficient credits for renew`
            : `Bot #${bot.id} renew failed: ${
                error instanceof Error ? error.message : "unknown error"
              }`
        );
      }
    }

    const stale = await prisma.bot.findMany({
      where: {
        expiresAt: { lte: now },
        status: {
          in: [BotStatus.running, BotStatus.stopped, BotStatus.queued],
        },
      },
      take: 50,
      orderBy: { expiresAt: "asc" },
    });

    for (const bot of stale) {
      await this.markExpired(bot, `Bot #${bot.id} expired`);
    }

    return { checked: due.length, expired: stale.length };
  }
}
