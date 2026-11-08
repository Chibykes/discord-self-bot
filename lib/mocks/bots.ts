export type BotStatus =
  | "running"
  | "stopped"
  | "disabled"
  | "expired"
  | "queued";

export type MockBot = {
  id: number;
  owner: string;
  ownerId: string;
  guildId: string;
  channelId: string;
  status: BotStatus;
  notificationMethod: "discord" | "telegram";
  expiresAt: string | null;
  createdAt: string;
};

export const initialBots: MockBot[] = [
  {
    id: 1,
    owner: "Ada Okonkwo",
    ownerId: "usr_01",
    guildId: "112233445566",
    channelId: "998877665544",
    status: "running",
    notificationMethod: "discord",
    expiresAt: "2026-12-01T00:00:00.000Z",
    createdAt: "2026-08-12T11:00:00.000Z",
  },
  {
    id: 2,
    owner: "Ada Okonkwo",
    ownerId: "usr_01",
    guildId: "112233445566",
    channelId: "554433221100",
    status: "stopped",
    notificationMethod: "telegram",
    expiresAt: null,
    createdAt: "2026-08-15T08:20:00.000Z",
  },
  {
    id: 3,
    owner: "Ben Carter",
    ownerId: "usr_02",
    guildId: "778899001122",
    channelId: "334455667788",
    status: "running",
    notificationMethod: "discord",
    expiresAt: "2026-10-15T00:00:00.000Z",
    createdAt: "2026-08-21T16:00:00.000Z",
  },
  {
    id: 4,
    owner: "Chioma Eze",
    ownerId: "usr_03",
    guildId: "667788990011",
    channelId: "223344556677",
    status: "disabled",
    notificationMethod: "discord",
    expiresAt: "2026-09-30T00:00:00.000Z",
    createdAt: "2026-07-03T12:00:00.000Z",
  },
];
