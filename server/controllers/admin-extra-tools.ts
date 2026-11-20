import "server-only";

import { ExtraToolService } from "@/server/services/extra-tools";
import { GeneralUtils } from "@/server/utils";
import { HttpResponse } from "@/server/utils/http";

const adminActor = { role: "admin" } as const;

export class AdminExtraToolsController {
  static listTools(req: Request) {
    const query = new URL(req.url).searchParams;
    return HttpResponse.send(200, async () => ({
      tools: await ExtraToolService.list(adminActor, {
        kind: GeneralUtils.text(query.get("kind")) || undefined,
        userId: GeneralUtils.text(query.get("userId")) || undefined,
      }),
    }));
  }

  static async createTool(req: Request) {
    const input = await GeneralUtils.readJson(req);
    return HttpResponse.send(201, async () => ({
      tool: await ExtraToolService.create(adminActor, {
        kind: GeneralUtils.text(input.kind),
        userId: GeneralUtils.text(input.userId),
        ...(typeof input.enabled === "boolean"
          ? { enabled: input.enabled }
          : {}),
      }),
    }));
  }

  static getTool(id: string) {
    return HttpResponse.send(200, async () => ({
      tool: await ExtraToolService.get(adminActor, id),
    }));
  }

  static async updateTool(req: Request, id: string) {
    const input = await GeneralUtils.readJson(req);
    return HttpResponse.send(200, async () =>
      ExtraToolService.update(adminActor, id, {
        ...(typeof input.enabled === "boolean"
          ? { enabled: input.enabled }
          : {}),
      }),
    );
  }

  static async createAttachment(req: Request, toolId: string) {
    const input = await GeneralUtils.readJson(req);
    return HttpResponse.send(201, async () =>
      ExtraToolService.createAttachment(adminActor, toolId, {
        botId: Number(input.botId),
        message: GeneralUtils.text(input.message),
        ...(typeof input.enabled === "boolean"
          ? { enabled: input.enabled }
          : {}),
      }),
    );
  }

  static async updateAttachment(
    req: Request,
    toolId: string,
    attachmentId: string,
  ) {
    const input = await GeneralUtils.readJson(req);
    return HttpResponse.send(200, async () =>
      ExtraToolService.updateAttachment(adminActor, toolId, attachmentId, {
        ...("message" in input
          ? { message: GeneralUtils.text(input.message) }
          : {}),
        ...(typeof input.enabled === "boolean"
          ? { enabled: input.enabled }
          : {}),
      }),
    );
  }

  static deleteAttachment(toolId: string, attachmentId: string) {
    return HttpResponse.send(200, async () =>
      ExtraToolService.deleteAttachment(adminActor, toolId, attachmentId),
    );
  }
}
