import "server-only";

import { ClerkUser } from "@/server/middleware/clerk-user";
import { BotActionService } from "@/server/services/bot-actions";
import { GeneralUtils } from "@/server/utils";
import { HttpResponse } from "@/server/utils/http";

export class MeBotActionsController {
  private static async actor() {
    const { user, response } = await ClerkUser.require();
    if (!user) return { actor: null, response };
    return { actor: { role: "user" as const, userId: user.id }, response: null };
  }

  static async listActions(id: string) {
    const { actor, response } = await this.actor();
    if (!actor) return response;
    return HttpResponse.send(200, async () => ({
      actions: await BotActionService.list(actor, Number(id)),
    }));
  }

  static async upsertAction(req: Request, id: string, kind: string) {
    const { actor, response } = await this.actor();
    if (!actor) return response;
    const input = await GeneralUtils.readJson(req);
    return HttpResponse.send(200, async () =>
      BotActionService.upsert(actor, Number(id), kind, {
        ...(typeof input.enabled === "boolean"
          ? { enabled: input.enabled }
          : {}),
        ...("config" in input ? { config: input.config } : {}),
      }),
    );
  }
}
