import { GeneralUtils } from "../utils/index.js";
import type { Config } from "../types/index.js";

const configurations: Config[] = GeneralUtils.getSecrets();

export default configurations;
