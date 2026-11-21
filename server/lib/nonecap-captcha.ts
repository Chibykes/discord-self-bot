import "server-only";

import { NoneCap } from "nonecap";
import type { Captcha } from "discord.js-selfbot-v13";
import { AppLogger } from "@/server/utils/logger";

const DISCORD_CAPTCHA_URL = "https://discord.com";

let client: NoneCap | null = null;

function getClient() {
  const apiKey = process.env.NONECAP_API_KEY?.trim();
  if (!apiKey) return null;
  if (!client) {
    client = new NoneCap({ apiKey });
  }
  return client;
}

/**
 * discord.js-selfbot-v13 captchaSolver: solve Discord hCaptcha via NoneCap.
 * Returns the token string the REST layer retries with.
 * @see https://nonecap.com/sdk/
 */
export async function solveDiscordCaptcha(
  captcha: Captcha,
  userAgent: string,
): Promise<string> {
  const nc = getClient();
  if (!nc) {
    const err = new Error("CAPTCHA_SOLVER_NOT_CONFIGURED");
    err.cause =
      "Set NONECAP_API_KEY (nc_live_… from dashboard.nonecap.com) to solve Discord captchas";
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
