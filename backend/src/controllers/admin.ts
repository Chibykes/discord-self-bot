import type { Request, Response } from "express";
import { AdminService } from "../services/admin.js";
import { AdminServiceError } from "../types/index.js";
import { GeneralUtils } from "../utils/index.js";

function body(req: Request) {
  return (req.body ?? {}) as Record<string, unknown>;
}

async function send(
  res: Response,
  status: number,
  work: () => Promise<unknown>
) {
  try {
    const data = await work();
    if (status === 204) {
      res.status(204).send();
      return;
    }
    res.status(status).json(data);
  } catch (error) {
    if (error instanceof AdminServiceError) {
      res.status(error.status).json({ error: error.message });
      return;
    }
    throw error;
  }
}

export default class AdminController {
  public static overview(_req: Request, res: Response) {
    return send(res, 200, async () => AdminService.overview());
  }

  public static listUsers(req: Request, res: Response) {
    return send(res, 200, async () => ({
      users: await AdminService.listUsers({
        q: GeneralUtils.text(req.query.q),
        limit: GeneralUtils.clampLimit(req.query.limit),
      }),
    }));
  }

  public static createUser(req: Request, res: Response) {
    const input = body(req);
    return send(res, 201, async () => ({
      user: await AdminService.createUser({
        name: GeneralUtils.text(input.name),
        email: GeneralUtils.text(input.email),
        clerkId: GeneralUtils.text(input.clerkId),
      }),
    }));
  }

  public static updateUser(req: Request, res: Response) {
    const input = body(req);
    return send(res, 200, async () => ({
      user: await AdminService.updateUser(
        GeneralUtils.firstParam(req.params.id) ?? "",
        {
          ...(input.name !== undefined
            ? { name: GeneralUtils.text(input.name) }
            : {}),
          ...(input.email !== undefined
            ? { email: GeneralUtils.text(input.email) }
            : {}),
          ...(typeof input.disabled === "boolean"
            ? { disabled: input.disabled }
            : {}),
        }
      ),
    }));
  }

  public static listBots(req: Request, res: Response) {
    return send(res, 200, async () => ({
      bots: await AdminService.listBots({
        q: GeneralUtils.text(req.query.q),
        status: GeneralUtils.text(req.query.status),
        limit: GeneralUtils.clampLimit(req.query.limit),
      }),
    }));
  }

  public static getBot(req: Request, res: Response) {
    return send(res, 200, async () => ({
      bot: await AdminService.getBot(
        Number(GeneralUtils.firstParam(req.params.id))
      ),
    }));
  }

  public static createBot(req: Request, res: Response) {
    const input = body(req);
    return send(res, 201, async () => ({
      bot: await AdminService.createBot({
        userId: GeneralUtils.text(input.userId),
        discordToken: GeneralUtils.text(input.discordToken),
        channelId:
          GeneralUtils.text(input.discordChannelId) ||
          GeneralUtils.text(input.channelId),
        guildId: GeneralUtils.text(input.guildId),
        notificationMethod: GeneralUtils.text(input.notificationMethod),
        telegramBotToken: GeneralUtils.text(input.telegramBotToken),
        telegramChatId: GeneralUtils.text(input.telegramChatId),
        expiresAt: GeneralUtils.text(input.expiresAt),
      }),
    }));
  }

  public static setBotStatus(req: Request, res: Response, status: string) {
    return send(res, 200, async () => ({
      bot: await AdminService.setBotStatus(
        Number(GeneralUtils.firstParam(req.params.id)),
        status
      ),
    }));
  }

  public static deleteBot(req: Request, res: Response) {
    return send(res, 204, async () => {
      await AdminService.deleteBot(
        Number(GeneralUtils.firstParam(req.params.id))
      );
    });
  }

  public static listLogs(req: Request, res: Response) {
    const botId = Number(req.query.botId);
    return send(res, 200, async () => ({
      logs: await AdminService.listLogs({
        q: GeneralUtils.text(req.query.q),
        level: GeneralUtils.text(req.query.level),
        userId: GeneralUtils.text(req.query.userId),
        limit: GeneralUtils.clampLimit(req.query.limit, 100),
        ...(Number.isInteger(botId) ? { botId } : {}),
      }),
    }));
  }
}
