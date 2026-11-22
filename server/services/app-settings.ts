import "server-only";

import prisma from "@/server/lib/prisma";
import { TokenCrypto } from "@/server/lib/token-crypto";
import { AdminServiceError } from "@/server/types";

export const APP_SETTING_KEYS = {
  nonecapApiKey: "nonecap_api_key",
} as const;

export type NonecapSettingView = {
  key: typeof APP_SETTING_KEYS.nonecapApiKey;
  hasValue: boolean;
  maskedValue: string | null;
  source: "database" | "env" | "none";
  updatedAt: string | null;
};

export class AppSettingsService {
  static async getOpen(key: string): Promise<string> {
    const row = await prisma.appSetting.findUnique({ where: { key } });
    if (!row?.value?.trim()) return "";
    return TokenCrypto.open(row.value).trim();
  }

  static async getNonecapSetting(): Promise<NonecapSettingView> {
    const key = APP_SETTING_KEYS.nonecapApiKey;
    const row = await prisma.appSetting.findUnique({ where: { key } });
    const dbPlain = row?.value?.trim()
      ? TokenCrypto.open(row.value).trim()
      : "";
    const envPlain = process.env.NONECAP_API_KEY?.trim() ?? "";

    if (dbPlain) {
      return {
        key,
        hasValue: true,
        maskedValue: TokenCrypto.mask(dbPlain),
        source: "database",
        updatedAt: row?.updatedAt.toISOString() ?? null,
      };
    }

    if (envPlain) {
      return {
        key,
        hasValue: true,
        maskedValue: TokenCrypto.mask(envPlain),
        source: "env",
        updatedAt: null,
      };
    }

    return {
      key,
      hasValue: false,
      maskedValue: null,
      source: "none",
      updatedAt: null,
    };
  }

  /**
   * Set sealed DB value. Empty string clears the DB row (env fallback remains).
   */
  static async updateNonecapApiKey(apiKey: string): Promise<NonecapSettingView> {
    const key = APP_SETTING_KEYS.nonecapApiKey;
    const trimmed = apiKey.trim();

    if (!trimmed) {
      await prisma.appSetting.deleteMany({ where: { key } });
      return this.getNonecapSetting();
    }

    if (trimmed.length < 8) {
      throw new AdminServiceError(400, "NoneCap API key looks too short");
    }

    await prisma.appSetting.upsert({
      where: { key },
      create: { key, value: TokenCrypto.seal(trimmed) },
      update: { value: TokenCrypto.seal(trimmed) },
    });
    return this.getNonecapSetting();
  }
}
