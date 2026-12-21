import "server-only";

import { AdminService } from "@/server/services/admin";
import { GeneralUtils } from "@/server/utils";
import { HttpResponse } from "@/server/utils/http";

export default class AdminController {
  static overview() {
    return HttpResponse.send(200, async () => AdminService.overview());
  }

  static listUsers(req: Request) {
    const query = new URL(req.url).searchParams;
    return HttpResponse.send(200, async () => ({
      users: await AdminService.listUsers({
        q: GeneralUtils.text(query.get("q")),
        limit: GeneralUtils.clampLimit(query.get("limit")),
      }),
    }));
  }

  static async createUser(req: Request) {
    const input = await GeneralUtils.readJson(req);
    return HttpResponse.send(201, async () => ({
      user: await AdminService.createUser({
        name: GeneralUtils.text(input.name),
        email: GeneralUtils.text(input.email),
        clerkId: GeneralUtils.text(input.clerkId),
      }),
    }));
  }

  static async updateUser(req: Request, id: string) {
    const input = await GeneralUtils.readJson(req);
    return HttpResponse.send(200, async () => ({
      user: await AdminService.updateUser(id, {
        ...(input.name !== undefined
          ? { name: GeneralUtils.text(input.name) }
          : {}),
        ...(input.email !== undefined
          ? { email: GeneralUtils.text(input.email) }
          : {}),
        ...(typeof input.disabled === "boolean"
          ? { disabled: input.disabled }
          : {}),
      }),
    }));
  }

  static listBots(req: Request) {
    const query = new URL(req.url).searchParams;
    return HttpResponse.send(200, async () => ({
      bots: await AdminService.listBots({
        q: GeneralUtils.text(query.get("q")),
        status: GeneralUtils.text(query.get("status")),
        limit: GeneralUtils.clampLimit(query.get("limit")),
      }),
    }));
  }

  static getBot(id: string) {
    return HttpResponse.send(200, async () => ({
      bot: await AdminService.getBot(Number(id)),
    }));
  }

  static async createBot(req: Request) {
    const input = await GeneralUtils.readJson(req);
    return HttpResponse.send(201, async () =>
      AdminService.createBot({
        ...(GeneralUtils.text(input.userId)
          ? { userId: GeneralUtils.text(input.userId) }
          : {}),
        discordToken: GeneralUtils.text(input.discordToken),
        channelId:
          GeneralUtils.text(input.discordChannelId) ||
          GeneralUtils.text(input.channelId),
        guildId: GeneralUtils.text(input.guildId),
        notificationMethod: GeneralUtils.text(input.notificationMethod),
        telegramBotToken: GeneralUtils.text(input.telegramBotToken),
        telegramChatId: GeneralUtils.text(input.telegramChatId),
        expiresAt: GeneralUtils.text(input.expiresAt),
        ...("notes" in input ? { notes: GeneralUtils.text(input.notes) } : {}),
        ...("joinMessageTemplate" in input
          ? { joinMessageTemplate: GeneralUtils.text(input.joinMessageTemplate) }
          : {}),
      }),
    );
  }

  static async updateBot(req: Request, id: string) {
    const input = await GeneralUtils.readJson(req);
    return HttpResponse.send(200, async () =>
      AdminService.updateBot(Number(id), {
        ...("userId" in input ? { userId: GeneralUtils.text(input.userId) } : {}),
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
        ...("expiresAt" in input
          ? { expiresAt: GeneralUtils.text(input.expiresAt) }
          : {}),
        ...("notes" in input ? { notes: GeneralUtils.text(input.notes) } : {}),
        ...("joinMessageTemplate" in input
          ? { joinMessageTemplate: GeneralUtils.text(input.joinMessageTemplate) }
          : {}),
      }),
    );
  }

  static setBotStatus(id: string, status: string) {
    return HttpResponse.send(200, async () =>
      AdminService.setBotStatus(Number(id), status),
    );
  }

  static restartBot(id: string) {
    return HttpResponse.send(200, async () => AdminService.restartBot(Number(id)));
  }

  static deleteBot(id: string) {
    return HttpResponse.send(204, async () => {
      await AdminService.deleteBot(Number(id));
    });
  }

  static listLogs(req: Request) {
    const query = new URL(req.url).searchParams;
    const rawBotId = query.get("botId");
    const botId = rawBotId ? Number(rawBotId) : NaN;
    return HttpResponse.send(200, async () => ({
      logs: await AdminService.listLogs({
        q: GeneralUtils.text(query.get("q")),
        level: GeneralUtils.text(query.get("level")),
        userId: GeneralUtils.text(query.get("userId")),
        limit: GeneralUtils.clampLimit(query.get("limit"), 100),
        ...(Number.isInteger(botId) && botId > 0 ? { botId } : {}),
      }),
    }));
  }

  static clearLogs(req: Request) {
    const rawBotId = new URL(req.url).searchParams.get("botId");
    return HttpResponse.send(200, async () =>
      AdminService.clearLogs(rawBotId ? Number(rawBotId) : undefined),
    );
  }
}
