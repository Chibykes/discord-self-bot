import "server-only";

import type { Prisma } from "@/generated/prisma/client";
import { ActionKind } from "@/generated/prisma/enums";
import prisma from "@/server/lib/prisma";
import {
  parseActionConfig,
  parseActionKind,
  softFriendConfig,
  softJoinConfig,
} from "@/server/lib/actions/parse";
import { TokenCrypto } from "@/server/lib/token-crypto";
import { BotService, type BotActor } from "@/server/services/bots";
import { AdminServiceError } from "@/server/types";

const ALL_KINDS = Object.values(ActionKind);

export type BotActionRecord = {
  id: string;
  botId: number;
  kind: ActionKind;
  enabled: boolean;
  config: Record<string, unknown>;
  updatedAt: string;
};

function softConfig(kind: ActionKind, raw: unknown): Record<string, unknown> {
  if (kind === ActionKind.join_notification) return softJoinConfig(raw);
  return softFriendConfig(raw);
}

/** Mask the Telegram bot token before it ever leaves the server. */
function maskForClient(kind: ActionKind, config: Record<string, unknown>) {
  if (kind !== ActionKind.join_notification) return config;
  return {
    ...config,
    telegramBotToken: TokenCrypto.mask(
      (config.telegramBotToken as string | null | undefined) ?? null,
    ),
  };
}

/** Seal the Telegram bot token before it is persisted. */
function sealForStorage(kind: ActionKind, config: Record<string, unknown>) {
  if (kind !== ActionKind.join_notification) return config;
  const token = config.telegramBotToken as string | null | undefined;
  return {
    ...config,
    telegramBotToken: token ? TokenCrypto.seal(token) : null,
  };
}

function serialize(row: {
  id: string;
  botId: number;
  kind: ActionKind;
  enabled: boolean;
  config: unknown;
  updatedAt: Date;
}): BotActionRecord {
  return {
    id: row.id,
    botId: row.botId,
    kind: row.kind,
    enabled: row.enabled,
    // Stored config may predate a validation change — never throw on read.
    config: maskForClient(row.kind, softConfig(row.kind, row.config)),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function emptyAction(botId: number, kind: ActionKind): BotActionRecord {
  return {
    id: "",
    botId,
    kind,
    enabled: false,
    config: maskForClient(kind, softConfig(kind, {})),
    updatedAt: new Date(0).toISOString(),
  };
}

export class BotActionService {
  private static async requireMutable(actor: BotActor) {
    if (actor.role === "admin") return;
    const user = await prisma.user.findUnique({ where: { id: actor.userId } });
    if (!user || user.disabled || user.isSystem) {
      throw new AdminServiceError(403, "Account cannot manage bot actions");
    }
  }

  private static owned(actor: BotActor) {
    return actor.role === "user" ? { userId: actor.userId } : {};
  }

  private static async requireBot(actor: BotActor, botId: number) {
    if (!Number.isInteger(botId)) {
      throw new AdminServiceError(400, "Bot id is invalid");
    }
    const bot = await prisma.bot.findFirst({
      where: { id: botId, ...this.owned(actor) },
    });
    if (!bot) throw new AdminServiceError(404, "Bot not found");
    return bot;
  }

  static async list(actor: BotActor, botId: number): Promise<BotActionRecord[]> {
    const bot = await this.requireBot(actor, botId);
    const rows = await prisma.botAction.findMany({ where: { botId: bot.id } });
    const byKind = new Map(rows.map((row) => [row.kind, row]));
    return ALL_KINDS.map((kind) => {
      const row = byKind.get(kind);
      return row ? serialize(row) : emptyAction(bot.id, kind);
    });
  }

  static async upsert(
    actor: BotActor,
    botId: number,
    kindInput: string,
    input: { enabled?: boolean; config?: unknown },
  ): Promise<{ action: BotActionRecord; queued: boolean }> {
    await this.requireMutable(actor);
    const bot = await this.requireBot(actor, botId);
    const kind = parseActionKind(kindInput);

    const existing = await prisma.botAction.findUnique({
      where: { botId_kind: { botId: bot.id, kind } },
    });

    const enabled =
      typeof input.enabled === "boolean" ? input.enabled : existing?.enabled ?? false;

    // Merge partial config over the stored one — the UI sends only changed
    // fields (e.g. keeps a Telegram token blank to leave it untouched).
    const existingRaw =
      existing && typeof existing.config === "object" && existing.config !== null
        ? (existing.config as Record<string, unknown>)
        : {};
    const patch =
      input.config && typeof input.config === "object"
        ? (input.config as Record<string, unknown>)
        : {};
    const mergedConfig = { ...existingRaw, ...patch };

    // Enabling requires a valid config; disabling may keep a partial draft.
    const parsedConfig = enabled
      ? parseActionConfig(kind, mergedConfig)
      : softConfig(kind, mergedConfig);
    const storedConfig = sealForStorage(kind, parsedConfig);

    const row = await prisma.$transaction(async (tx) => {
      const action = await tx.botAction.upsert({
        where: { botId_kind: { botId: bot.id, kind } },
        create: {
          botId: bot.id,
          kind,
          enabled,
          config: storedConfig as Prisma.InputJsonValue,
        },
        update: { enabled, config: storedConfig as Prisma.InputJsonValue },
      });

      // Dual-write join fields onto Bot columns — runtime still reads them.
      if (kind === ActionKind.join_notification) {
        const join = softJoinConfig(storedConfig);
        await tx.bot.update({
          where: { id: bot.id },
          data: {
            preferredNotificationMethod: join.preferredNotificationMethod,
            joinMessageTemplate: join.joinMessageTemplate,
            guildId: join.guildId,
            discordChannelId: join.discordChannelId,
            telegramChatId: join.telegramChatId,
            telegramBotToken: join.telegramBotToken
              ? TokenCrypto.seal(join.telegramBotToken)
              : null,
          },
        });
      }

      return action;
    });

    const queued = await BotService.reloadRuntimeIfRunning(bot.id);

    return { action: serialize(row), queued };
  }
}
