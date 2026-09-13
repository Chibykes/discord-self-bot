import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: [
    "@prisma/client",
    "@prisma/adapter-pg",
    "pg",
    "winston",
    "winston-daily-rotate-file",
    "discord.js-selfbot-v13",
    "@trickstarcandina/discordjs-selfbot",
    "node-telegram-bot-api",
  ],
};

export default nextConfig;
