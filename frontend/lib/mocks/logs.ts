export type LogLevel = "info" | "warn" | "error";

export type MockLog = {
  id: string;
  level: LogLevel;
  message: string;
  botId: number | null;
  owner: string | null;
  createdAt: string;
};

export const initialLogs: MockLog[] = [
  {
    id: "log_01",
    level: "info",
    message: "Bot #1 connected successfully",
    botId: 1,
    owner: "Ada Okonkwo",
    createdAt: "2026-09-11T12:01:00.000Z",
  },
  {
    id: "log_02",
    level: "warn",
    message: "Rate limit approaching for guild 778899001122",
    botId: 3,
    owner: "Ben Carter",
    createdAt: "2026-09-11T12:05:22.000Z",
  },
  {
    id: "log_03",
    level: "error",
    message: "Login failed for bot #4: invalid token",
    botId: 4,
    owner: "Chioma Eze",
    createdAt: "2026-09-11T12:08:41.000Z",
  },
  {
    id: "log_04",
    level: "info",
    message: "User Diego Alvarez signed up",
    botId: null,
    owner: "Diego Alvarez",
    createdAt: "2026-09-11T12:12:10.000Z",
  },
  {
    id: "log_05",
    level: "info",
    message: "Bot #2 stopped by admin",
    botId: 2,
    owner: "Ada Okonkwo",
    createdAt: "2026-09-11T12:20:03.000Z",
  },
  {
    id: "log_06",
    level: "warn",
    message: "Telegram notify skipped: missing chat id",
    botId: 2,
    owner: "Ada Okonkwo",
    createdAt: "2026-09-11T12:22:55.000Z",
  },
];
