import "server-only";

import { ActionKind } from "@/generated/prisma/enums";
import { AdminServiceError } from "@/server/types";
import type {
  FriendWelcomeConfig,
  JoinNotificationConfig,
} from "@/server/lib/actions/types";

const MESSAGE_MAX = 2000;

function asRecord(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  return raw as Record<string, unknown>;
}

function asString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function parseJoinNotificationConfig(
  raw: unknown,
): JoinNotificationConfig {
  const data = asRecord(raw);
  const method = asString(data.preferredNotificationMethod) || "discord";
  if (method !== "discord" && method !== "telegram") {
    throw new AdminServiceError(400, "preferredNotificationMethod is invalid");
  }
  const template = asString(data.joinMessageTemplate) || "standard";
  if (template !== "standard" && template !== "legacy") {
    throw new AdminServiceError(400, "joinMessageTemplate is invalid");
  }
  const telegramBotToken = asString(data.telegramBotToken) || null;
  const telegramChatId = asString(data.telegramChatId) || null;
  if (method === "telegram" && (!telegramBotToken || !telegramChatId)) {
    throw new AdminServiceError(
      400,
      "telegramBotToken and telegramChatId are required",
    );
  }
  return {
    preferredNotificationMethod: method,
    guildId: asString(data.guildId) || null,
    discordChannelId: asString(data.discordChannelId) || null,
    telegramBotToken,
    telegramChatId,
    joinMessageTemplate: template,
  };
}

export function parseFriendWelcomeConfig(raw: unknown): FriendWelcomeConfig {
  const data = asRecord(raw);
  const message = asString(data.message);
  if (!message) {
    throw new AdminServiceError(400, "message is required");
  }
  if (message.length > MESSAGE_MAX) {
    throw new AdminServiceError(
      400,
      `message must be at most ${MESSAGE_MAX} characters`,
    );
  }
  return { message };
}

export function parseActionConfig(kind: ActionKind, raw: unknown) {
  if (kind === ActionKind.join_notification) {
    return parseJoinNotificationConfig(raw);
  }
  if (kind === ActionKind.friend_welcome) {
    return parseFriendWelcomeConfig(raw);
  }
  throw new AdminServiceError(400, "Unknown action kind");
}

export function parseActionKind(value: string): ActionKind {
  if (value === ActionKind.join_notification) {
    return ActionKind.join_notification;
  }
  if (value === ActionKind.friend_welcome) {
    return ActionKind.friend_welcome;
  }
  throw new AdminServiceError(400, "Invalid action kind");
}

/** Soft parse for runtime — never throw; return safe defaults. */
export function softJoinConfig(raw: unknown): JoinNotificationConfig {
  try {
    return parseJoinNotificationConfig(raw);
  } catch {
    const data = asRecord(raw);
    return {
      preferredNotificationMethod:
        asString(data.preferredNotificationMethod) === "telegram"
          ? "telegram"
          : "discord",
      guildId: asString(data.guildId) || null,
      discordChannelId: asString(data.discordChannelId) || null,
      telegramBotToken: asString(data.telegramBotToken) || null,
      telegramChatId: asString(data.telegramChatId) || null,
      joinMessageTemplate:
        asString(data.joinMessageTemplate) === "legacy" ? "legacy" : "standard",
    };
  }
}

export function softFriendConfig(raw: unknown): FriendWelcomeConfig {
  const data = asRecord(raw);
  return { message: asString(data.message) };
}
