import { Api } from "node-telegram-bot-api";
import type { Config } from "../types/index.js";
import { createOwnerLogger } from "../utils/logger.js";

export default class Telegram {
  private config: Config;
  private log;

  constructor(config: Config) {
    this.config = config;
    this.log = createOwnerLogger(config.OWNER, config.ID);
  }

  async sendMessage(message: string) {
    try {
      if (!this.config.TELEGRAM_BOT_TOKEN) {
        throw new Error("Telegram bot token is required");
      }

      if (!this.config.TELEGRAM_CHAT_ID) {
        throw new Error("Telegram chat ID is required");
      }

      this.log.info("Sending Telegram notification");

      const api = new Api(this.config.TELEGRAM_BOT_TOKEN);
      const result = await api.sendMessage({
        chat_id: this.config.TELEGRAM_CHAT_ID,
        text: message,
      });

      this.log.info("Telegram notification sent", {
        chatId: this.config.TELEGRAM_CHAT_ID,
        messageId: result.message_id,
      });

      return result;
    } catch (error) {
      this.log.error("Failed to send Telegram notification", { error });
      throw new Error(`Failed to send message: ${error}`);
    }
  }
}
