const routes = {
  me: "/me",
  meBots: {
    bots: "/me/bots",
    bot: (id: number | string) => `/me/bots/${id}`,
    botStart: (id: number | string) => `/me/bots/${id}/start`,
    botPause: (id: number | string) => `/me/bots/${id}/pause`,
    botStop: (id: number | string) => `/me/bots/${id}/stop`,
    logs: "/me/logs",
  },
  admin: {
    overview: "/admin/overview",
    users: "/admin/users",
    user: (id: string) => `/admin/users/${id}`,
    bots: "/admin/bots",
    bot: (id: number | string) => `/admin/bots/${id}`,
    botStart: (id: number | string) => `/admin/bots/${id}/start`,
    botStop: (id: number | string) => `/admin/bots/${id}/stop`,
    botDisable: (id: number | string) => `/admin/bots/${id}/disable`,
    botEnable: (id: number | string) => `/admin/bots/${id}/enable`,
    logs: "/admin/logs",
  },
} as const;

export default routes;
