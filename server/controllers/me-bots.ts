import "server-only";

import { ClerkUser } from "@/server/middleware/clerk-user";
import { BotService } from "@/server/services/bots";
import { GeneralUtils } from "@/server/utils";
import { HttpResponse } from "@/server/utils/http";
import { RateLimit } from "@/server/utils/rate-limit";

export class MeBotsController {
  private static async actor() {
    const { user, response } = await ClerkUser.require();
    if (!user) return { actor: null, response };
    return { actor: { role: "user" as const, userId: user.id }, response: null };
  }

  private static rateLimited(userId: string, action: string) {
    if (!RateLimit.allow(`bot-${action}:${userId}`, 10, 60_000)) {
      return HttpResponse.error(429, "Too many requests — try again shortly");
    }
    return null;
  }

  static async listBots(req: Request) {
    const { actor, response } = await this.actor();
    if (!actor) return response;
    const query = new URL(req.url).searchParams;
    return HttpResponse.send(200, async () => ({
      bots: await BotService.list(actor, {
        q: GeneralUtils.text(query.get("q")),
        status: GeneralUtils.text(query.get("status")),
        limit: GeneralUtils.clampLimit(query.get("limit")),
      }),
    }));
  }

  static async createBot(req: Request) {
    const { actor, response } = await this.actor();
    if (!actor) return response;
    const limited = this.rateLimited(actor.userId, "create");
    if (limited) return limited;
    const input = await GeneralUtils.readJson(req);
    return HttpResponse.send(201, async () =>
      BotService.create(actor, {
        discordToken: GeneralUtils.text(input.discordToken),
        channelId:
          GeneralUtils.text(input.discordChannelId) ||
          GeneralUtils.text(input.channelId),
        guildId: GeneralUtils.text(input.guildId),
        notificationMethod: GeneralUtils.text(input.notificationMethod),
        telegramBotToken: GeneralUtils.text(input.telegramBotToken),
        telegramChatId: GeneralUtils.text(input.telegramChatId),
        periods: Number(input.periods),
        ...(typeof input.autoRenew === "boolean"
          ? { autoRenew: input.autoRenew }
          : {}),
        ...("notes" in input ? { notes: GeneralUtils.text(input.notes) } : {}),
        ...("joinMessageTemplate" in input
          ? { joinMessageTemplate: GeneralUtils.text(input.joinMessageTemplate) }
          : {}),
      }),
    );
  }

  static async getBot(id: string) {
    const { actor, response } = await this.actor();
    if (!actor) return response;
    return HttpResponse.send(200, async () => ({
      bot: await BotService.get(actor, Number(id)),
    }));
  }

  static async updateBot(req: Request, id: string) {
    const { actor, response } = await this.actor();
    if (!actor) return response;
    const input = await GeneralUtils.readJson(req);
    return HttpResponse.send(200, async () =>
      BotService.update(actor, Number(id), {
        ...("discordToken" in input
          ? { discordToken: GeneralUtils.text(input.discordToken) }
          : {}),
        ...("channelId" in input || "discordChannelId" in input
          ? {
              channelId:
                GeneralUtils.text(input.discordChannelId) ||
                GeneralUtils.text(input.channelId),
            }
          : {}),
        ...("guildId" in input ? { guildId: GeneralUtils.text(input.guildId) } : {}),
        ...("notificationMethod" in input
          ? { notificationMethod: GeneralUtils.text(input.notificationMethod) }
          : {}),
        ...("telegramBotToken" in input
          ? { telegramBotToken: GeneralUtils.text(input.telegramBotToken) }
          : {}),
        ...("telegramChatId" in input
          ? { telegramChatId: GeneralUtils.text(input.telegramChatId) }
          : {}),
        ...(typeof input.autoRenew === "boolean"
          ? { autoRenew: input.autoRenew }
          : {}),
        ...("notes" in input ? { notes: GeneralUtils.text(input.notes) } : {}),
        ...("joinMessageTemplate" in input
          ? { joinMessageTemplate: GeneralUtils.text(input.joinMessageTemplate) }
          : {}),
      }),
    );
  }

  static async renewBot(id: string) {
    const { actor, response } = await this.actor();
    if (!actor) return response;
    return HttpResponse.send(200, async () => ({
      bot: await BotService.renew(actor, Number(id)),
    }));
  }

  static async start(id: string) {
    const { actor, response } = await this.actor();
    if (!actor) return response;
    const limited = this.rateLimited(actor.userId, "start");
    if (limited) return limited;
    return HttpResponse.send(200, async () =>
      BotService.setStatus(actor, Number(id), "running"),
    );
  }

  static async pause(id: string) {
    const { actor, response } = await this.actor();
    if (!actor) return response;
    const botId = Number(id);
    return HttpResponse.send(200, async () =>
      BotService.setStatus(
        actor,
        botId,
        "stopped",
        `Bot #${botId} pause queued`,
      ),
    );
  }

  static async stop(id: string) {
    const { actor, response } = await this.actor();
    if (!actor) return response;
    return HttpResponse.send(200, async () =>
      BotService.setStatus(actor, Number(id), "stopped"),
    );
  }

  static async restart(id: string) {
    const { actor, response } = await this.actor();
    if (!actor) return response;
    const limited = this.rateLimited(actor.userId, "restart");
    if (limited) return limited;
    return HttpResponse.send(200, async () =>
      BotService.restart(actor, Number(id)),
    );
  }

  static async listLogs(req: Request) {
    const { actor, response } = await this.actor();
    if (!actor) return response;
    const query = new URL(req.url).searchParams;
    const botId = Number(query.get("botId"));
    return HttpResponse.send(200, async () => ({
      logs: await BotService.listLogs(actor, {
        q: GeneralUtils.text(query.get("q")),
        level: GeneralUtils.text(query.get("level")),
        limit: GeneralUtils.clampLimit(query.get("limit"), 100),
        ...(Number.isInteger(botId) && botId > 0 ? { botId } : {}),
      }),
    }));
  }
}
