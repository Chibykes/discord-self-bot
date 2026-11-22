import type { ListBotsParams, ListLogsParams, ListUsersParams } from "@/services/admin/types";
import type { ListExtraToolsParams } from "@/services/extra-tools/types";

export const queryKeys = {
  me: ["me"] as const,
  meWallet: ["me", "wallet"] as const,
  meBilling: ["me", "billing"] as const,
  meBots: (params?: ListBotsParams) => ["me", "bots", params ?? {}] as const,
  meBot: (id: number) => ["me", "bots", id] as const,
  meLogs: (params?: ListLogsParams) => ["me", "logs", params ?? {}] as const,
  meTools: (params?: ListExtraToolsParams) =>
    ["me", "tools", params ?? {}] as const,
  meTool: (id: string) => ["me", "tools", id] as const,
  admin: {
    all: ["admin"] as const,
    overview: ["admin", "overview"] as const,
    users: (params?: ListUsersParams) => ["admin", "users", params ?? {}] as const,
    bots: (params?: ListBotsParams) => ["admin", "bots", params ?? {}] as const,
    bot: (id: number) => ["admin", "bots", id] as const,
    logs: (params?: ListLogsParams) => ["admin", "logs", params ?? {}] as const,
    tools: (params?: ListExtraToolsParams) =>
      ["admin", "tools", params ?? {}] as const,
    tool: (id: string) => ["admin", "tools", id] as const,
    settings: {
      nonecap: ["admin", "settings", "nonecap"] as const,
    },
    billing: {
      rates: ["admin", "billing", "rates"] as const,
      depositMethods: ["admin", "billing", "deposit-methods"] as const,
      botPrice: ["admin", "billing", "bot-price"] as const,
      deposits: (params?: Record<string, unknown>) =>
        ["admin", "billing", "deposits", params ?? {}] as const,
    },
  },
} as const;

export default queryKeys;
