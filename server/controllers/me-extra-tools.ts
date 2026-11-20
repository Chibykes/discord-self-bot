import "server-only";

import { ClerkUser } from "@/server/middleware/clerk-user";
import { ExtraToolService } from "@/server/services/extra-tools";
import { GeneralUtils } from "@/server/utils";
import { HttpResponse } from "@/server/utils/http";

export class MeExtraToolsController {
  private static async actor() {
    const { user, response } = await ClerkUser.require();
    if (!user) return { actor: null, response };
    return { actor: { role: "user" as const, userId: user.id }, response: null };
  }

  static async listTools(req: Request) {
    const { actor, response } = await this.actor();
    if (!actor) return response;
    const query = new URL(req.url).searchParams;
    return HttpResponse.send(200, async () => ({
      tools: await ExtraToolService.list(actor, {
        kind: GeneralUtils.text(query.get("kind")) || undefined,
      }),
    }));
  }

  static async createTool(req: Request) {
    const { actor, response } = await this.actor();
    if (!actor) return response;
    const input = await GeneralUtils.readJson(req);
    return HttpResponse.send(201, async () => ({
      tool: await ExtraToolService.create(actor, {
        kind: GeneralUtils.text(input.kind),
        ...(typeof input.enabled === "boolean"
          ? { enabled: input.enabled }
          : {}),
      }),
    }));
  }

  static async getTool(id: string) {
    const { actor, response } = await this.actor();
    if (!actor) return response;
    return HttpResponse.send(200, async () => ({
      tool: await ExtraToolService.get(actor, id),
    }));
  }

  static async updateTool(req: Request, id: string) {
    const { actor, response } = await this.actor();
    if (!actor) return response;
    const input = await GeneralUtils.readJson(req);
    return HttpResponse.send(200, async () =>
      ExtraToolService.update(actor, id, {
        ...(typeof input.enabled === "boolean"
          ? { enabled: input.enabled }
          : {}),
      }),
    );
  }

  static async createAttachment(req: Request, toolId: string) {
    const { actor, response } = await this.actor();
    if (!actor) return response;
    const input = await GeneralUtils.readJson(req);
    return HttpResponse.send(201, async () =>
      ExtraToolService.createAttachment(actor, toolId, {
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
    const { actor, response } = await this.actor();
    if (!actor) return response;
    const input = await GeneralUtils.readJson(req);
    return HttpResponse.send(200, async () =>
      ExtraToolService.updateAttachment(actor, toolId, attachmentId, {
        ...("message" in input
          ? { message: GeneralUtils.text(input.message) }
          : {}),
        ...(typeof input.enabled === "boolean"
          ? { enabled: input.enabled }
          : {}),
      }),
    );
  }

  static async deleteAttachment(toolId: string, attachmentId: string) {
    const { actor, response } = await this.actor();
    if (!actor) return response;
    return HttpResponse.send(200, async () =>
      ExtraToolService.deleteAttachment(actor, toolId, attachmentId),
    );
  }
}
