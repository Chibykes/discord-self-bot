import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 1 vCPU / 1GB VPS: standalone runtime, single webpack worker, lower peak RAM.
  output: "standalone",
  productionBrowserSourceMaps: false,
  experimental: {
    cpus: 1,
    webpackMemoryOptimizations: true,
  },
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
