import dotenv from "dotenv";
import Discord from "./utils/discord.js";
import configurations from "./config/index.js";
import logger from "./utils/logger.js";

dotenv.config();

const main = async () => {
  logger.info("Application starting", {
    configCount: configurations.length,
  });

  for (const config of configurations) {
    const ownerLogger = logger.child({
      owner: config.OWNER,
      configId: config.ID,
    });
    ownerLogger.info("Initializing Discord client");

    try {
      const discord = new Discord(config);
      await discord.initialize();
      ownerLogger.info("Discord client initialized");
    } catch (error) {
      ownerLogger.error("Failed to initialize Discord client", { error });
      throw error;
    }
  }

  logger.info("All clients initialized");
};

main().catch((error) => {
  logger.error("Fatal application error", { error });
  process.exit(1);
});

process.on("unhandledRejection", (reason) => {
  logger.error("Unhandled promise rejection", { reason });
});

process.on("uncaughtException", (error) => {
  logger.error("Uncaught exception", { error });
  process.exit(1);
});
