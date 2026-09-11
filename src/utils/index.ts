import moment from "moment-timezone";
import { TIMEZONE } from "../constants/index.js";
import { existsSync, readFileSync } from "fs";
import { resolve } from "path";
import stripJsonComments from "strip-json-comments";
import type { Config } from "../types/index.js";

export class GeneralUtils {
  static momentWithTimezone = () => {
    return moment().tz(TIMEZONE);
  };

  static formatDateTime(dateTime: string | Date) {
    return moment(dateTime).tz(TIMEZONE).format("YYYY-MM-DD HH:mm:ss");
  }

  static getFormattedTime() {
    return this.momentWithTimezone().format("YYYY-MM-DD HH:mm:ss");
  }

  static isConfigurationExpired(expiryIsoDate: string) {
    const momentExpiryDate = moment(expiryIsoDate).tz(TIMEZONE);
    return this.momentWithTimezone().isAfter(momentExpiryDate, "days");
  }

  static formatGuildNameToGuildChannelName(guildName: string) {
    return guildName
      .toLowerCase()
      .replace(/[^a-z0-9\s_-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-")
      .replace(/^-|-$/g, "")
      .replace(/^_+|_+$/g, "")
      .trim();
  }

  static getSecrets() {
    const path = resolve(process.cwd(), "secrets.json");
    if (!existsSync(path)) {
      throw new Error(
        `Missing ${path}. Create secrets.json (JSONC comments allowed).`
      );
    }
    
    const raw = readFileSync(path, "utf8");
    const parsed: unknown = JSON.parse(stripJsonComments(raw));

    if (!Array.isArray(parsed)) {
      throw new Error("secrets.json must be a JSON array of config objects");
    }

    return parsed as Config[];
  }
}
