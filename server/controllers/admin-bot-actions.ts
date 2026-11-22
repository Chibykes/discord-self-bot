import "server-only";

import { BotActionService } from "@/server/services/bot-actions";
import { GeneralUtils } from "@/server/utils";
import { HttpResponse } from "@/server/utils/http";

const adminActor = { role: "admin" } as const;

export class AdminBotActionsController {
  static listActions(id: string) {
    return HttpResponse.send(200, async () => ({
      actions: await BotActionService.list(adminActor, Number(id)),
    }));
  }

  static async upsertAction(req: Request, id: string, kind: string) {
    const input = await GeneralUtils.readJson(req);
    return HttpResponse.send(200, async () =>
      BotActionService.upsert(adminActor, Number(id), kind, {
        ...(typeof input.enabled === "boolean"
          ? { enabled: input.enabled }
          : {}),
        ...("config" in input ? { config: input.config } : {}),
      }),
    );
  }
}
