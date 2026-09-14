import type { ListBotsParams, ListLogsParams, ListUsersParams } from "@/services/admin/types";

export const queryKeys = {
  me: ["me"] as const,
  meBots: (params?: ListBotsParams) => ["me", "bots", params ?? {}] as const,
  meBot: (id: number) => ["me", "bots", id] as const,
  meLogs: (params?: ListLogsParams) => ["me", "logs", params ?? {}] as const,
  admin: {
    all: ["admin"] as const,
    overview: ["admin", "overview"] as const,
    users: (params?: ListUsersParams) => ["admin", "users", params ?? {}] as const,
    bots: (params?: ListBotsParams) => ["admin", "bots", params ?? {}] as const,
    bot: (id: number) => ["admin", "bots", id] as const,
    logs: (params?: ListLogsParams) => ["admin", "logs", params ?? {}] as const,
  },
} as const;

export default queryKeys;
