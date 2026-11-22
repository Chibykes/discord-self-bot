import "server-only";

import { BotStatus, ExtraToolKind } from "@/generated/prisma/enums";
import prisma from "@/server/lib/prisma";
import { BotService, type BotActor } from "@/server/services/bots";
import { SystemUser } from "@/server/services/system-user";
import { AdminServiceError } from "@/server/types";

const MESSAGE_MAX = 2000;

const toolInclude = {
  attachments: {
    include: {
      bot: {
        select: {
          id: true,
          owner: true,
          discordUsername: true,
          discordDisplayName: true,
          status: true,
          userId: true,
        },
      },
    },
    orderBy: { createdAt: "asc" as const },
  },
  user: { select: { id: true, name: true, email: true, isSystem: true } },
} as const;

export type ExtraToolRecord = {
  id: string;
  userId: string;
  kind: ExtraToolKind;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
  ownerName: string | null;
  ownerEmail: string | null;
  ownerIsSystem: boolean;
  attachments: ExtraToolAttachmentRecord[];
};

export type ExtraToolAttachmentRecord = {
  id: string;
  extraToolId: string;
  botId: number;
  message: string;
  enabled: boolean;
  createdAt: string;
  updatedAt: string;
  bot: {
    id: number;
    owner: string;
    discordUsername: string | null;
    discordDisplayName: string | null;
    status: string;
  };
};

export type CreateExtraToolInput = {
  kind: string;
  userId?: string;
  enabled?: boolean;
};

export type UpdateExtraToolInput = {
  enabled?: boolean;
};

export type CreateAttachmentInput = {
  botId: number;
  message: string;
  enabled?: boolean;
};

export type UpdateAttachmentInput = {
  message?: string;
  enabled?: boolean;
};

function serializeAttachment(
  row: {
    id: string;
    extraToolId: string;
    botId: number;
    message: string;
    enabled: boolean;
    createdAt: Date;
    updatedAt: Date;
    bot: {
      id: number;
      owner: string;
      discordUsername: string | null;
      discordDisplayName: string | null;
      status: string;
    };
  },
): ExtraToolAttachmentRecord {
  return {
    id: row.id,
    extraToolId: row.extraToolId,
    botId: row.botId,
    message: row.message,
    enabled: row.enabled,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    bot: {
      id: row.bot.id,
      owner: row.bot.owner,
      discordUsername: row.bot.discordUsername,
      discordDisplayName: row.bot.discordDisplayName,
      status: row.bot.status,
    },
  };
}

function serializeTool(
  row: {
    id: string;
    userId: string;
    kind: ExtraToolKind;
    enabled: boolean;
    createdAt: Date;
    updatedAt: Date;
    user?: {
      id: string;
      name: string;
      email: string;
      isSystem?: boolean;
    } | null;
    attachments: Parameters<typeof serializeAttachment>[0][];
  },
): ExtraToolRecord {
  return {
    id: row.id,
    userId: row.userId,
    kind: row.kind,
    enabled: row.enabled,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    ownerName: row.user?.name ?? null,
    ownerEmail: row.user?.email ?? null,
    ownerIsSystem: Boolean(row.user?.isSystem),
    attachments: row.attachments.map(serializeAttachment),
  };
}

function parseKind(value: string): ExtraToolKind {
  const kind = value.trim();
  if (kind === ExtraToolKind.friend_welcome) return ExtraToolKind.friend_welcome;
  throw new AdminServiceError(400, "Unknown extra tool kind");
}

function requireMessage(value: string) {
  const message = value.trim();
  if (!message) {
    throw new AdminServiceError(400, "Welcome message is required");
  }
  if (message.length > MESSAGE_MAX) {
    throw new AdminServiceError(
      400,
      `Welcome message is too long (max ${MESSAGE_MAX})`,
    );
  }
  return message;
}

export class ExtraToolService {
  private static async requireMutable(actor: BotActor) {
    if (actor.role === "admin") return;
    const user = await prisma.user.findUnique({ where: { id: actor.userId } });
    if (!user || user.disabled || user.isSystem) {
      throw new AdminServiceError(403, "Account cannot manage extra tools");
    }
  }

  private static owned(actor: BotActor) {
    return actor.role === "user" ? { userId: actor.userId } : {};
  }

  private static async requireTool(actor: BotActor, id: string) {
    const tool = await prisma.extraTool.findFirst({
      where: { id, ...this.owned(actor) },
      include: toolInclude,
    });
    if (!tool) throw new AdminServiceError(404, "Extra tool not found");
    return tool;
  }

  /** Admin may pass real user id, or "system" / blank → System user. */
  private static async resolveOwnerId(
    actor: BotActor,
    inputUserId?: string,
  ): Promise<string> {
    if (actor.role === "user") {
      if (inputUserId && inputUserId !== actor.userId) {
        throw new AdminServiceError(403, "Cannot create tools for another user");
      }
      return actor.userId;
    }
    const raw = inputUserId?.trim() ?? "";
    if (!raw || raw === "system") {
      const system = await SystemUser.ensure();
      return system.id;
    }
    const user = await prisma.user.findUnique({ where: { id: raw } });
    if (!user) {
      throw new AdminServiceError(404, "User not found");
    }
    return user.id;
  }

  static async list(
    actor: BotActor,
    query: { userId?: string; kind?: string } = {},
  ): Promise<ExtraToolRecord[]> {
    const kindFilter = query.kind?.trim()
      ? parseKind(query.kind)
      : undefined;

    let userFilter: string | undefined;
    if (actor.role === "user") {
      userFilter = actor.userId;
    } else if (query.userId?.trim()) {
      userFilter = await this.resolveOwnerId(actor, query.userId);
    }

    const tools = await prisma.extraTool.findMany({
      where: {
        ...(userFilter ? { userId: userFilter } : {}),
        ...(kindFilter ? { kind: kindFilter } : {}),
      },
      include: toolInclude,
      orderBy: { createdAt: "desc" },
    });
    return tools.map(serializeTool);
  }

  static async get(actor: BotActor, id: string): Promise<ExtraToolRecord> {
    return serializeTool(await this.requireTool(actor, id));
  }

  static async create(
    actor: BotActor,
    input: CreateExtraToolInput,
  ): Promise<ExtraToolRecord> {
    await this.requireMutable(actor);
    const kind = parseKind(input.kind);
    const userId = await this.resolveOwnerId(actor, input.userId);

    try {
      const tool = await prisma.extraTool.create({
        data: {
          userId,
          kind,
          enabled: input.enabled !== false,
        },
        include: toolInclude,
      });
      return serializeTool(tool);
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2002"
      ) {
        throw new AdminServiceError(
          409,
          "This extra tool already exists for the user",
        );
      }
      throw error;
    }
  }

  static async update(
    actor: BotActor,
    id: string,
    input: UpdateExtraToolInput,
  ): Promise<{ tool: ExtraToolRecord; queuedBotIds: number[] }> {
    await this.requireMutable(actor);
    const existing = await this.requireTool(actor, id);

    if (typeof input.enabled !== "boolean") {
      throw new AdminServiceError(400, "enabled must be a boolean");
    }

    const tool = await prisma.extraTool.update({
      where: { id: existing.id },
      data: { enabled: input.enabled },
      include: toolInclude,
    });

    const queuedBotIds: number[] = [];
    for (const attachment of tool.attachments) {
      if (!attachment.enabled) continue;
      const queued = await BotService.reloadRuntimeIfRunning(attachment.botId);
      if (queued) queuedBotIds.push(attachment.botId);
    }

    return { tool: serializeTool(tool), queuedBotIds };
  }

  static async createAttachment(
    actor: BotActor,
    toolId: string,
    input: CreateAttachmentInput,
  ): Promise<{ attachment: ExtraToolAttachmentRecord; queued: boolean }> {
    await this.requireMutable(actor);
    const tool = await this.requireTool(actor, toolId);
    const message = requireMessage(input.message);
    const botId = Number(input.botId);
    if (!Number.isInteger(botId) || botId <= 0) {
      throw new AdminServiceError(400, "botId is invalid");
    }

    const bot = await prisma.bot.findFirst({
      where: {
        id: botId,
        userId: tool.userId,
        ...(actor.role === "user" ? { userId: actor.userId } : {}),
      },
    });
    if (!bot) {
      throw new AdminServiceError(404, "Bot not found for this tool owner");
    }

    const existingKind = await prisma.extraToolAttachment.findFirst({
      where: {
        botId,
        extraTool: { kind: tool.kind },
      },
      select: { id: true },
    });
    if (existingKind) {
      throw new AdminServiceError(
        409,
        "This bot already has a friend welcome attachment",
      );
    }

    try {
      const attachment = await prisma.extraToolAttachment.create({
        data: {
          extraToolId: tool.id,
          botId,
          message,
          enabled: input.enabled !== false,
        },
        include: {
          bot: {
            select: {
              id: true,
              owner: true,
              discordUsername: true,
              discordDisplayName: true,
              status: true,
              userId: true,
            },
          },
        },
      });

      const shouldReload =
        tool.enabled &&
        attachment.enabled &&
        bot.status === BotStatus.running;
      const queued = shouldReload
        ? await BotService.reloadRuntimeIfRunning(botId)
        : false;

      return { attachment: serializeAttachment(attachment), queued };
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "code" in error &&
        error.code === "P2002"
      ) {
        throw new AdminServiceError(409, "Bot is already attached to this tool");
      }
      throw error;
    }
  }

  static async updateAttachment(
    actor: BotActor,
    toolId: string,
    attachmentId: string,
    input: UpdateAttachmentInput,
  ): Promise<{ attachment: ExtraToolAttachmentRecord; queued: boolean }> {
    await this.requireMutable(actor);
    const tool = await this.requireTool(actor, toolId);
    const existing = tool.attachments.find((row) => row.id === attachmentId);
    if (!existing) {
      throw new AdminServiceError(404, "Attachment not found");
    }

    const data: { message?: string; enabled?: boolean } = {};
    if (input.message !== undefined) {
      data.message = requireMessage(input.message);
    }
    if (typeof input.enabled === "boolean") {
      data.enabled = input.enabled;
    }
    if (Object.keys(data).length === 0) {
      throw new AdminServiceError(400, "No attachment fields to update");
    }

    const attachment = await prisma.extraToolAttachment.update({
      where: { id: attachmentId },
      data,
      include: {
        bot: {
          select: {
            id: true,
            owner: true,
            discordUsername: true,
            discordDisplayName: true,
            status: true,
            userId: true,
          },
        },
      },
    });

    const queued = await BotService.reloadRuntimeIfRunning(attachment.botId);
    return { attachment: serializeAttachment(attachment), queued };
  }

  static async deleteAttachment(
    actor: BotActor,
    toolId: string,
    attachmentId: string,
  ): Promise<{ queued: boolean }> {
    await this.requireMutable(actor);
    const tool = await this.requireTool(actor, toolId);
    const existing = tool.attachments.find((row) => row.id === attachmentId);
    if (!existing) {
      throw new AdminServiceError(404, "Attachment not found");
    }

    await prisma.extraToolAttachment.delete({ where: { id: attachmentId } });
    const queued = await BotService.reloadRuntimeIfRunning(existing.botId);
    return { queued };
  }

}
