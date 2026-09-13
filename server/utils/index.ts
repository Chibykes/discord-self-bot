import "server-only";

import { existsSync, readFileSync } from "fs";
import { resolve } from "path";
import moment from "moment-timezone";
import stripJsonComments from "strip-json-comments";
import { TIMEZONE } from "@/server/constants";
import type { Config } from "@/server/types";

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

  static text(value: unknown) {
    return typeof value === "string" ? value.trim() : "";
  }

  static firstParam(value: string | string[] | undefined) {
    return Array.isArray(value) ? value[0] : value;
  }

  static clampLimit(value: unknown, fallback = 50) {
    const n = Number(value);
    if (!Number.isFinite(n) || n < 1) return fallback;
    return Math.min(Math.floor(n), 200);
  }

  static isEmail(value: string) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  }

  static async readJson(req: Request) {
    try {
      const body: unknown = await req.json();
      if (body && typeof body === "object" && !Array.isArray(body)) {
        return body as Record<string, unknown>;
      }
    } catch {
      // empty or non-json body
    }
    return {};
  }

  static getSecrets() {
    const path = resolve(process.cwd(), "secrets.jsonc");
    if (!existsSync(path)) {
      throw new Error(
        `Missing ${path}. Create secrets.jsonc (JSONC comments allowed).`,
      );
    }

    const raw = readFileSync(path, "utf8");
    const parsed: unknown = JSON.parse(stripJsonComments(raw));

    if (!Array.isArray(parsed)) {
      throw new Error("secrets.jsonc must be a JSON array of config objects");
    }

    return parsed as Config[];
  }
}
