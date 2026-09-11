import { Client, GuildMember, TextChannel } from "discord.js-selfbot-v13";
import type { ChannelTypes } from "discord.js-selfbot-v13/typings/enums.js";
import type { Config } from "../types/index.js";
import { GeneralUtils } from "../utils/index.js";
import { createOwnerLogger, type Logger } from "../utils/logger.js";
import Telegram from "./telegram.js";

export default class Discord {
  private client: Client;
  private config: Config;
  private log: Logger;

  constructor(config: Config) {
    this.client = new Client({});
    this.config = config;
    this.log = createOwnerLogger(config.OWNER, config.ID);
  }

  async initialize() {
    this.log.info("Registering Discord event handlers");
    this.client.once("ready", this.handleOnReady);
    this.client.on("guildMemberAdd", this.handleOnGuildMemberAdd);
    this.client.on("error", (error) => {
      this.log.error("Discord client error event", { error });
    });
    await this.login();
  }

  async login() {
    try {
      const discordToken = this.config.DISCORD_TOKEN;
      if (!discordToken) {
        this.log.error("Discord login aborted: token missing");
        throw new Error("Discord token is required");
      }

      this.log.info("Logging in to Discord");
      await this.client.login(discordToken);
      this.log.info("Discord login successful");
    } catch (error) {
      this.log.error("Discord login failed", { error });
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
      const channel = this.client.channels.cache.get(
        this.config.DISCORD_CHANNEL_ID
      ) as TextChannel | undefined;

      if (!channel) {
        throw new Error("Channel not found");
      }

      switch (this.config.PREFERRED_NOTIFICATION_METHOD) {
        case "discord":
          let channelToSendMessage = channel;
          const isGuildIdProvided = this.isGuildProvided();

          if (isGuildIdProvided && guildName) {
            const returnedChannel = await this.createOrRetrieveChannel(
              guildName
            );

            if (returnedChannel instanceof TextChannel) {
              channelToSendMessage = returnedChannel;
            }
          }

          const sent = await channelToSendMessage.send(message);
          this.log.info("Discord notification sent", {
            channelId: channelToSendMessage.id,
            guildName: guildName ?? null,
          });
          return sent;
        case "telegram":
          const telegram = new Telegram(this.config);
          await telegram.sendMessage(message);
          break;
        default:
          throw new Error("Preferred notification method not found");
      }
    } catch (error) {
      this.log.error("Failed to send notification", {
        error,
        method: this.config.PREFERRED_NOTIFICATION_METHOD,
        guildName: guildName ?? null,
      });
      throw new Error(`Failed to send message: ${error}`);
    }
  }

  async createOrRetrieveChannel(guildName: string) {
    if (!this.config.GUILD_ID) {
      throw new Error("Guild ID is required");
    }

    const guild = this.client.guilds.cache.get(this.config.GUILD_ID);
    if (!guild) {
      throw new Error("Guild not found");
    }

    const generatedChannelName =
      GeneralUtils.formatGuildNameToGuildChannelName(guildName);

    const channel = guild.channels.cache.find(
      (channel) =>
        channel.name === generatedChannelName && channel.type === "GUILD_TEXT"
    );

    if (!channel) {
      this.log.info("Creating guild text channel", {
        guildId: this.config.GUILD_ID,
        channelName: generatedChannelName,
      });
      const newChannel = await guild.channels.create<ChannelTypes.GUILD_TEXT>(
        generatedChannelName,
        {
          type: 0,
        }
      );
      this.log.info("Guild text channel created", {
        channelId: newChannel.id,
        channelName: generatedChannelName,
      });
      return newChannel;
    }

    this.log.debug("Reusing existing guild text channel", {
      channelId: channel.id,
      channelName: generatedChannelName,
    });
    return channel;
  }

  // ------------------------------------------------------------
  // Callback functions for Discord events
  //
  // Why we use arrow functions?
  // Because we want to use the 'this' keyword inside the callback functions
  // and arrow functions are more concise and easier to read than regular functions
  // ------------------------------------------------------------

  handleOnReady = async () => {
    try {
      this.log.info("Discord client ready", {
        userTag: this.client?.user?.tag,
        userId: this.client?.user?.id,
      });
    } catch (error) {
      this.log.error("Failed to handle ready event", { error });
      throw new Error(`Failed to handle on ready: ${error}`);
    }
  };

  handleOnGuildMemberAdd = async (member: GuildMember) => {
    try {
      const username = member?.user?.username;
      const userId = member?.user?.id;
      const guildName = member?.guild?.name;
      const guildId = member?.guild?.id;

      this.log.info("Guild member joined", {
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
          this.log.warn("Subscription expired; skipping member notification", {
            expiresAt,
          });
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

      const message =
        `:bust_in_silhouette: **User:**       \`${username}\`\n` +
        `:id: **ID:**            \`${userId}\`\n` +
        `:round_pushpin: **Server:**   \`${guildName}\``;

      await this.sendMessage(message, guildName);
      this.log.info("Guild member join notification dispatched", {
        userId,
        guildId,
      });
    } catch (error) {
      this.log.error("Failed to handle guild member add", { error });
      throw new Error(`Failed to handle guild member add: ${error}`);
    }
  };
}
