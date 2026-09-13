import "server-only";

import type { Config } from "@/server/types";
import { GeneralUtils } from "@/server/utils";

export class AppConfig {
  static load(): Config[] {
    return GeneralUtils.getSecrets();
  }
}
