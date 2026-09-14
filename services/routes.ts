const routes = {
  me: "/me",
  meWallet: "/me/wallet",
  meBilling: "/me/billing",
  meDeposits: "/me/deposits",
  meDepositsVerify: "/me/deposits/verify",
  meBots: {
    bots: "/me/bots",
    bot: (id: number | string) => `/me/bots/${id}`,
    botStart: (id: number | string) => `/me/bots/${id}/start`,
    botPause: (id: number | string) => `/me/bots/${id}/pause`,
    botStop: (id: number | string) => `/me/bots/${id}/stop`,
    botRenew: (id: number | string) => `/me/bots/${id}/renew`,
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
    billing: {
      rates: "/admin/billing/rates",
      rate: (code: string) => `/admin/billing/rates/${code}`,
      depositMethods: "/admin/billing/deposit-methods",
      depositMethod: (id: string) => `/admin/billing/deposit-methods/${id}`,
      botPrice: "/admin/billing/bot-price",
      deposits: "/admin/billing/deposits",
      adjust: "/admin/billing/adjust",
    },
  },
} as const;

export default routes;
