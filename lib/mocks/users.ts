export type MockUser = {
  id: string;
  name: string;
  email: string;
  disabled: boolean;
  botCount: number;
  createdAt: string;
};

export const initialUsers: MockUser[] = [
  {
    id: "usr_01",
    name: "Ada Okonkwo",
    email: "ada@example.com",
    disabled: false,
    botCount: 2,
    createdAt: "2026-08-12T10:00:00.000Z",
  },
  {
    id: "usr_02",
    name: "Ben Carter",
    email: "ben@example.com",
    disabled: false,
    botCount: 1,
    createdAt: "2026-08-20T14:30:00.000Z",
  },
  {
    id: "usr_03",
    name: "Chioma Eze",
    email: "chioma@example.com",
    disabled: true,
    botCount: 3,
    createdAt: "2026-07-02T09:15:00.000Z",
  },
  {
    id: "usr_04",
    name: "Diego Alvarez",
    email: "diego@example.com",
    disabled: false,
    botCount: 0,
    createdAt: "2026-09-01T18:45:00.000Z",
  },
];
