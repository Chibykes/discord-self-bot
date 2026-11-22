import "server-only";

import { invalidateNoneCapClient } from "@/server/lib/nonecap-captcha";
import { AppSettingsService } from "@/server/services/app-settings";
import { GeneralUtils } from "@/server/utils";
import { HttpResponse } from "@/server/utils/http";

export class AdminSettingsController {
  static getNonecap() {
    return HttpResponse.send(200, async () => ({
      setting: await AppSettingsService.getNonecapSetting(),
    }));
  }

  static async updateNonecap(req: Request) {
    const input = await GeneralUtils.readJson(req);
    return HttpResponse.send(200, async () => {
      const setting = await AppSettingsService.updateNonecapApiKey(
        GeneralUtils.text(input.apiKey),
      );
      invalidateNoneCapClient();
      return { setting };
    });
  }
}
