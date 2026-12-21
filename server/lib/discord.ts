import "server-only";

import {
  ChannelType,
  Client,
  Events,
  GuildMember,
  RelationshipType,
  type RelationshipUpdateData,
  type SendableChannels,
} from "@trickstarcandina/discordjs-selfbot";
import type { Config } from "@/server/types";
import { GeneralUtils } from "@/server/utils";
import { AppLogger, type Logger } from "@/server/utils/logger";
import Telegram from "@/server/lib/telegram";
import { solveDiscordCaptcha } from "@/server/lib/nonecap-captcha";

import { RateLimit } from "@/server/utils/rate-limit";

const FRIEND = RelationshipType.Friend;
const GUILD_SUBSCRIPTIONS_BULK = 37;

export type DiscordIdentity = {
  userId: string;
  username: string;
  displayName: string | null;
};

type ActivityLevel = "info" | "warn" | "error";

type DiscordHooks = {
  onDisconnect?: (reason: string) => void;
  onActivity?: (level: ActivityLevel, message: string) => void | Promise<void>;
  onProvisioned?: (space: { guildId: string }) => void | Promise<void>;
};

const SYSTEM_CHANNEL_NAME = "system";

export default class Discord {
  private client: Client;
  private config: Config;
  private log: Logger;
  private hooks: DiscordHooks;
  private connected = false;
  private stopping = false;

  constructor(config: Config, hooks: DiscordHooks = {}) {
    this.client = new Client({
      captchaRetryLimit: 3,
      captchaSolver: solveDiscordCaptcha,
      // Legacy READY shape (same as discord.js-selfbot-v13). The fork's default
      // enables CLIENT_STATE_V2, which nests guild names under `properties`
      // that the fork does not parse, leaving `guild.name` undefined.
      ws: { capabilities: 0 },
    });
    this.config = config;
    this.hooks = hooks;
    this.log = AppLogger.child(config.OWNER, config.ID);
  }

  private activityDetail(meta?: Record<string, unknown>) {
    if (!meta) return "";
    const token = this.config.DISCORD_TOKEN;
    const redact = (value: string) =>
      token ? value.replaceAll(token, "[redacted]") : value;
    return Object.entries(meta)
      .map(([key, value]) => {
        if (key === "error") {
          const message =
            value instanceof Error ? value.message : String(value ?? "");
          return message ? redact(message) : "";
        }
        if (value == null || value === "") return "";
        return `${key}=${redact(String(value))}`;
      })
      .filter(Boolean)
      .join(", ");
  }

  private record(
    level: ActivityLevel,
    message: string,
    meta?: Record<string, unknown>
  ) {
    if (level === "info") this.log.info(message, meta);
    else if (level === "warn") this.log.warn(message, meta);
    else this.log.error(message, meta);

    const detail = this.activityDetail(meta);
    const text = detail ? `${message} (${detail})` : message;
    void Promise.resolve(this.hooks.onActivity?.(level, text)).catch(
      (error) => {
        this.log.error("Failed to write activity log", { error });
      }
    );
  }

  get isConnected() {
    return this.connected;
  }

  identity(): DiscordIdentity | null {
    const user = this.client.user;
    if (!user?.id || !user.username) return null;
    return {
      userId: user.id,
      username: user.username,
      displayName: user.globalName || user.displayName || null,
    };
  }

  async initialize() {
    if (this.connected) return;

    this.record("info", "Registering Discord event handlers");
    this.client.once(Events.ClientReady, this.handleOnReady);

    const enabled = this.config.ENABLED_ACTIONS ?? {
      join_notification: true, // backward-safe default if missing
      friend_welcome: Boolean(this.config.FRIEND_WELCOME_MESSAGE?.trim()),
    };

    if (enabled.join_notification) {
      this.client.on(Events.GuildMemberAdd, this.handleOnGuildMemberAdd);
      this.client.on(Events.GuildCreate, (guild) =>
        this.subscribeGuilds([guild.id])
      );
      this.record("info", "Join notification handler registered");
    }
    if (this.log.isDebugEnabled()) this.registerDebugHandlers();
    if (enabled.friend_welcome && this.config.FRIEND_WELCOME_MESSAGE?.trim()) {
      this.client.on("relationshipAdd", this.handleOnRelationshipAdd);
      this.client.on("relationshipUpdate", this.handleOnRelationshipUpdate);
      this.record("info", "Friend welcome handler registered");
    }
    this.client.on(Events.Error, (error) => {
      this.record("error", "Discord client error", { error });
    });
    this.client.on(Events.Invalidated, () => {
      this.connected = false;
      this.record("error", "Discord session invalidated");
      this.hooks.onDisconnect?.("session invalidated");
    });

    try {
      await this.login();
      this.connected = true;
      if (
        enabled.join_notification &&
        this.config.PREFERRED_NOTIFICATION_METHOD !== "telegram"
      ) {
        await this.ensureNotificationGuild();
      }
    } catch (error) {
      await this.destroy().catch(() => undefined);
      throw error;
    }
  }

  /**
   * User accounts only receive GUILD_MEMBER_ADD for guilds they subscribed to
   * over the gateway (op 37). discord.js-selfbot-v13 sent this automatically;
   * the v14 fork does not.
   */
  private subscribeGuilds(guildIds: string[]) {
    const shard = this.client.ws.shards.first();
    if (!shard || guildIds.length === 0) return;

    // Gateway payloads are capped (~15 KB); keep each bulk request small.
    const chunkSize = 50;
    for (let i = 0; i < guildIds.length; i += chunkSize) {
      const subscriptions = Object.fromEntries(
        guildIds.slice(i, i + chunkSize).map((id) => [
          id,
          {
            typing: true,
            threads: true,
            activities: true,
            member_updates: true,
            thread_member_lists: [],
            members: [],
            channels: {},
          },
        ])
      );
      shard.send({ op: GUILD_SUBSCRIPTIONS_BULK, d: { subscriptions } });
    }
    this.log.debug("Guild subscriptions sent", { guilds: guildIds.length });
  }

  private registerDebugHandlers() {
    const token = this.config.DISCORD_TOKEN;
    this.client.on(Events.Debug, (message) => {
      this.log.debug(token ? message.replaceAll(token, "[redacted]") : message);
    });
    // "raw" is emitted at runtime but missing from the package typings.
    (this.client as unknown as NodeJS.EventEmitter).on(
      "raw",
      (packet: { t?: string | null; d?: { guild_id?: string } }) => {
        if (!packet.t) return;
        this.log.debug("Gateway dispatch", {
          type: packet.t,
          guildId: packet.d?.guild_id,
        });
      }
    );
  }

  private notificationGuildName() {
    const identity = this.identity();
    const label =
      identity?.displayName?.trim() || identity?.username?.trim() || "User";
    const suffix = " Server";
    const maxLabel = Math.max(1, 100 - suffix.length);
    return `${label.slice(0, maxLabel)}${suffix}`;
  }

  /**
   * If no guild id yet: create (or reuse) "{Display Name} Server", then persist guild id.
   * Alerts use createOrRetrieveChannel(sourceGuildName) inside that guild.
   */
  async ensureNotificationGuild() {
    const existingGuildId = this.config.GUILD_ID?.trim() ?? "";
    if (existingGuildId) {
      const guild = this.client.guilds.cache.get(existingGuildId);
      if (guild) {
        this.config.GUILD_ID = guild.id;
        this.record("info", "Using configured notification guild", {
          guildId: guild.id,
          guildName: guild.name,
        });
        return;
      }
    }

    // Channel-only mode: do not auto-create a guild.
    if (this.config.DISCORD_CHANNEL_ID?.trim()) {
      return;
    }

    const expectedName = this.notificationGuildName();
    const owned =
      this.client.guilds.cache.find(
        (guild) =>
          guild.ownerId === this.client.user?.id &&
          guild.name.toLowerCase() === expectedName.toLowerCase()
      ) ?? null;

    let guild = owned;
    if (!guild) {
      this.record("info", "Creating notification guild", {
        guildName: expectedName,
      });
      guild = await this.client.guilds.create({
        name: expectedName,
        channels: [{ name: SYSTEM_CHANNEL_NAME, type: ChannelType.GuildText }],
      });
      this.record("info", "Notification guild created", {
        guildId: guild.id,
        guildName: guild.name,
      });
    }

    this.config.GUILD_ID = guild.id;
    this.config.DISCORD_CHANNEL_ID = "";
    await Promise.resolve(this.hooks.onProvisioned?.({ guildId: guild.id }));
    this.record("info", "Notification guild ready", {
      guildId: guild.id,
      guildName: guild.name,
    });
  }

  async destroy() {
    if (this.stopping) return;
    this.stopping = true;
    this.connected = false;
    this.client.removeAllListeners();
    try {
      await this.client.destroy();
      this.record("info", "Discord client destroyed");
    } catch (error) {
      this.record("error", "Discord client destroy failed", { error });
      throw error;
    } finally {
      this.stopping = false;
    }
  }

  async login() {
    try {
      const discordToken = this.config.DISCORD_TOKEN;
      if (!discordToken) {
        this.record("error", "Discord login aborted: token missing");
        throw new Error("Discord token is required");
      }

      this.record("info", "Logging in to Discord");
      await this.client.login(discordToken);
      this.record("info", "Discord login successful");
    } catch (error) {
      this.record("error", "Discord login failed", { error });
      throw new Error(`Failed to login to Discord: ${error}`);
    }
  }

  isGuildProvided() {
    if (!this.config.GUILD_ID) {
      return false;
    }

    const guild = this.client.guilds.cache.get(this.config.GUILD_ID);
    return !!guild;
  }

  async sendMessage(message: string, guildName?: string) {
    try {
      switch (this.config.PREFERRED_NOTIFICATION_METHOD) {
        case "discord": {
          const channelOnly = Boolean(
            this.config.DISCORD_CHANNEL_ID?.trim() &&
              !this.config.GUILD_ID?.trim()
          );

          if (!channelOnly && !this.isGuildProvided()) {
            await this.ensureNotificationGuild();
          }

          let channelToSendMessage: SendableChannels | undefined;

          if (this.isGuildProvided()) {
            const channelKey = guildName?.trim() || SYSTEM_CHANNEL_NAME;
            const channel = await this.createOrRetrieveChannel(channelKey);
            if (channel.isSendable()) {
              channelToSendMessage = channel;
            }
          } else {
            channelToSendMessage = await this.resolveSendableChannel(
              this.config.DISCORD_CHANNEL_ID
            );
          }

          if (!channelToSendMessage) {
            throw new Error("Channel not found");
          }

          const sent = await channelToSendMessage.send(message);
          this.record("info", "Discord notification sent", {
            channelId: channelToSendMessage.id,
            guildName: guildName ?? null,
          });
          return sent;
        }
        case "telegram": {
          const telegram = new Telegram(this.config);
          await telegram.sendMessage(message);
          this.record("info", "Telegram notification sent", {
            chatId: this.config.TELEGRAM_CHAT_ID ?? null,
          });
          break;
        }
        default:
          throw new Error("Preferred notification method not found");
      }
    } catch (error) {
      this.record("error", "Failed to send notification", {
        error,
        method: this.config.PREFERRED_NOTIFICATION_METHOD,
        guildName: guildName ?? null,
      });
      throw new Error(`Failed to send message: ${error}`);
    }
  }

  /**
   * The fork does not cache READY `private_channels`, so DM / group DM channels
   * (and any uncached guild channel) must be fetched over REST.
   */
  private async resolveSendableChannel(channelId: string | undefined) {
    const id = channelId?.trim();
    if (!id) return undefined;
    const channel =
      this.client.channels.cache.get(id) ??
      (await this.client.channels.fetch(id).catch((error) => {
        this.record("warn", "Failed to fetch notification channel", {
          channelId: id,
          error,
        });
        return null;
      }));
    return channel?.isSendable() ? channel : undefined;
  }

  async createOrRetrieveChannel(guildName: string) {
    if (!this.config.GUILD_ID) {
      throw new Error("Guild ID is required");
    }

    const guild =
      this.client.guilds.cache.get(this.config.GUILD_ID) ??
      (await this.client.guilds.fetch(this.config.GUILD_ID).catch(() => null));
    if (!guild) {
      throw new Error("Guild not found");
    }

    const generatedChannelName =
      GeneralUtils.formatGuildNameToGuildChannelName(guildName);

    const channel = guild.channels.cache.find(
      (channel) =>
        channel.name === generatedChannelName &&
        channel.type === ChannelType.GuildText
    );

    if (!channel) {
      this.record("info", "Creating guild text channel", {
        guildId: this.config.GUILD_ID,
        channelName: generatedChannelName,
      });
      const newChannel = await guild.channels.create({
        name: generatedChannelName,
        type: ChannelType.GuildText,
      });
      this.record("info", "Guild text channel created", {
        channelId: newChannel.id,
        channelName: generatedChannelName,
      });
      return newChannel;
    }

    this.record("info", "Reusing existing guild text channel", {
      channelId: channel.id,
      channelName: generatedChannelName,
    });
    return channel;
  }

  handleOnReady = async () => {
    try {
      this.record("info", "Discord client ready", {
        userTag: this.client?.user?.tag,
        userId: this.client?.user?.id,
      });
      if (this.config.ENABLED_ACTIONS?.join_notification ?? true) {
        const guildIds = [...this.client.guilds.cache.keys()];
        this.subscribeGuilds(guildIds);
        this.record("info", "Subscribed to guild member events", {
          guilds: guildIds.length,
        });
      }
    } catch (error) {
      this.record("error", "Failed to handle ready event", { error });
      throw new Error(`Failed to handle on ready: ${error}`);
    }
  };

  handleOnGuildMemberAdd = async (member: GuildMember) => {
    try {
      const username = member?.user?.username;
      const userId = member?.user?.id;
      const guildId = member?.guild?.id;
      const guildName =
        member?.guild?.name ||
        (guildId
          ? (await this.client.guilds.fetch(guildId).catch(() => null))?.name
          : undefined);

      // Channel-only mode: only alert for the configured destination when monitoring
      // a single guild is not applicable — throttle join floods instead.
      if (!RateLimit.allow(`join-notify:${this.config.ID}`, 30, 60_000)) {
        this.record("warn", "Join notification rate limited", {
          guildId,
          userId,
        });
        return;
      }

      this.record("info", "Guild member joined", {
        username,
        userId,
        guildName,
        guildId,
      });

      let isExpired = false;
      const expiresAt = this.config.EXPIRES_AT;
      if (expiresAt) {
        isExpired = GeneralUtils.isConfigurationExpired(expiresAt);
        if (isExpired) {
          this.record(
            "warn",
            "Subscription expired; skipping member notification",
            {
              expiresAt,
            }
          );
          await this.sendMessage(
            `:x: **SUBSCRIPTION EXPIRED**\n` +
              `:clock: **Expired at:** \`${GeneralUtils.formatDateTime(
                expiresAt
              )}\`\n` +
              `:warning: **Please renew your subscription to continue using the tool**`
          );
          return;
        }
      }

      // const message =
      //   `:bust_in_silhouette: **User:**       \`${username}\`\n` +
      //   `:id: **ID:**            \`${userId}\`\n` +
      //   `:round_pushpin: **Server:**   \`${guildName}\``;

      const message =
        this.config.JOIN_MESSAGE_TEMPLATE === "legacy"
          ? `A new member, ${member.user.tag}, has joined the server: ${guildName}`
          : `:bust_in_silhouette: **User:**       \`${username}\`\n` +
            `:id: **ID:**            \`${userId}\`\n` +
            `:round_pushpin: **Server:**   \`${guildName}\``;

      await this.sendMessage(message, guildName);
      this.record("info", "Guild member join notification dispatched", {
        userId,
        guildId,
      });
    } catch (error) {
      this.record("error", "Failed to handle guild member add", { error });
    }
  };

  private friendWelcomeText() {
    return this.config.FRIEND_WELCOME_MESSAGE?.trim() || "";
  }

  private isFriendType(type: unknown) {
    return type === FRIEND;
  }

  private isCaptchaError(error: unknown) {
    if (!error || typeof error !== "object") return false;
    const message =
      error instanceof Error ? error.message : String(error ?? "");
    return (
      message.includes("CAPTCHA_SOLVER_NOT_IMPLEMENTED") ||
      message.includes("CAPTCHA_SOLVER_NOT_CONFIGURED") ||
      message.toLowerCase().includes("captcha")
    );
  }

  private isDiscordServerError(error: unknown) {
    if (!error || typeof error !== "object") return false;
    if (this.isCaptchaError(error)) return false;
    const code = "code" in error ? Number(error.code) : NaN;
    const status = "status" in error ? Number(error.status) : NaN;
    return code === 500 || status === 500;
  }

  private sleep(ms: number) {
    return new Promise<void>((resolve) => setTimeout(resolve, ms));
  }

  private async sendFriendWelcome(userId: string) {
    const message = this.friendWelcomeText();
    if (!message) return;

    // Window covers initial 15–45s delay plus 500 retries.
    if (
      !RateLimit.allow(`friend-welcome:${this.config.ID}:${userId}`, 1, 180_000)
    ) {
      this.record("warn", "Friend welcome rate limited", { userId });
      return;
    }

    if (
      this.config.EXPIRES_AT &&
      GeneralUtils.isConfigurationExpired(this.config.EXPIRES_AT)
    ) {
      this.record("warn", "Subscription expired; skipping friend welcome", {
        userId,
        expiresAt: this.config.EXPIRES_AT,
      });
      return;
    }

    const user = await this.client.users.fetch(userId);
    const delayMs = 5_000 + Math.floor(Math.random() * 10_001);
    this.record("info", "Friend welcome DM scheduled", {
      userId,
      username: user.username,
      delayMs,
    });
    await this.sleep(delayMs);

    const maxAttempts = 3;
    let lastError: unknown;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        await user.send(message);
        this.record("info", "Friend welcome DM sent", {
          userId,
          username: user.username,
          attempt,
        });
        return;
      } catch (error) {
        lastError = error;
        const retryable =
          this.isDiscordServerError(error) && attempt < maxAttempts;
        if (!retryable) break;

        const backoffMs = 5_000 * attempt;
        this.record("warn", "Friend welcome DM failed; retrying", {
          userId,
          username: user.username,
          attempt,
          backoffMs,
          error,
        });
        await this.sleep(backoffMs);
      }
    }

    throw lastError;
  }

  handleOnRelationshipAdd = async (userId: string) => {
    try {
      if (!this.friendWelcomeText()) return;
      const type = this.client.relationships.cache.get(userId);
      if (!this.isFriendType(type)) return;
      await this.sendFriendWelcome(userId);
    } catch (error) {
      this.record("error", "Failed to handle relationship add", {
        error,
        userId,
      });
    }
  };

  handleOnRelationshipUpdate = async (
    userId: string,
    oldData: RelationshipUpdateData,
    newData: RelationshipUpdateData
  ) => {
    try {
      if (!this.friendWelcomeText()) return;
      if (this.isFriendType(oldData?.type)) return;
      if (!this.isFriendType(newData?.type)) return;
      await this.sendFriendWelcome(userId);
    } catch (error) {
      this.record("error", "Failed to handle relationship update", {
        error,
        userId,
      });
    }
  };
}
