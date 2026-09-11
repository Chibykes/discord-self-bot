import moment from "moment-timezone";
import { TIMEZONE } from "../constants/index.js";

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
}
