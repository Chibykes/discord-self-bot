import "server-only";

import { NoneCap } from "nonecap";
import type { CaptchaError } from "@trickstarcandina/discordjs-selfbot";
import {
  APP_SETTING_KEYS,
  AppSettingsService,
} from "@/server/services/app-settings";
import { AppLogger } from "@/server/utils/logger";

const DISCORD_CAPTCHA_URL = "https://discord.com";

let client: NoneCap | null = null;
let cachedKey: string | null = null;

export function invalidateNoneCapClient() {
  client = null;
  cachedKey = null;
}

async function resolveApiKey() {
  const fromDb = await AppSettingsService.getOpen(APP_SETTING_KEYS.nonecapApiKey);
  if (fromDb) return fromDb;
  return process.env.NONECAP_API_KEY?.trim() ?? "";
}

async function getClient() {
  const apiKey = await resolveApiKey();
  if (!apiKey) return null;
  if (!client || cachedKey !== apiKey) {
    client = new NoneCap({ apiKey });
    cachedKey = apiKey;
  }
  return client;
}

/**
 * Discord client captchaSolver: solve Discord hCaptcha via NoneCap.
 * Key: DB app_settings.nonecap_api_key (sealed) → else NONECAP_API_KEY env.
 * @see https://nonecap.com/sdk/
 */
export async function solveDiscordCaptcha(
  captcha: CaptchaError,
  userAgent: string,
): Promise<string> {
  const nc = await getClient();
  if (!nc) {
    const err = new Error("CAPTCHA_SOLVER_NOT_CONFIGURED");
    err.cause =
      "Set NoneCap API key in Admin → Settings (or NONECAP_API_KEY env)";
    throw err;
  }

  const sitekey = captcha.captcha_sitekey;
  if (!sitekey) {
    throw new Error("Captcha sitekey missing from Discord challenge");
  }

  const rqdata = captcha.captcha_rqdata?.trim();
  const useEnterprise = Boolean(rqdata);

  AppLogger.info("Solving Discord captcha via NoneCap", {
    sitekey,
    enterprise: useEnterprise,
    userAgent: userAgent?.slice(0, 80),
  });

  const solve = useEnterprise
    ? await nc.solve({
        type: "hcaptcha_enterprise",
        sitekey,
        url: DISCORD_CAPTCHA_URL,
        rqdata,
      })
    : await nc.solve({
        type: "hcaptcha",
        sitekey,
        url: DISCORD_CAPTCHA_URL,
      });

  if (!solve.token) {
    throw new Error("NoneCap returned an empty captcha token");
  }

  AppLogger.info("NoneCap captcha solved", {
    solveId: solve.id,
    status: solve.status,
  });

  return solve.token;
}
