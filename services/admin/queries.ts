import { useQuery } from "@tanstack/react-query";
import {
  getBot,
  getBotPrice,
  getNonecapSetting,
  getOverview,
  getTool,
  listBillingDeposits,
  listBillingRates,
  listBots,
  listDepositMethods,
  listLogs,
  listTools,
  listUsers,
} from "@/services/admin";
import queryKeys from "@/services/query-keys";
import type { ListBotsParams, ListLogsParams, ListUsersParams } from "@/services/admin/types";
import type { ListExtraToolsParams } from "@/services/extra-tools/types";

export function adminOverviewQuery() {
  return {
    queryKey: queryKeys.admin.overview,
    queryFn: getOverview,
  };
}

export function useAdminOverview() {
  return useQuery(adminOverviewQuery());
}

export function adminUsersQuery(params: ListUsersParams = {}) {
  return {
    queryKey: queryKeys.admin.users(params),
    queryFn: () => listUsers(params),
  };
}

export function useAdminUsers(params: ListUsersParams = {}) {
  return useQuery(adminUsersQuery(params));
}

export function adminBotsQuery(params: ListBotsParams = {}) {
  return {
    queryKey: queryKeys.admin.bots(params),
    queryFn: () => listBots(params),
  };
}

export function useAdminBots(params: ListBotsParams = {}) {
  return useQuery(adminBotsQuery(params));
}

export function adminBotQuery(id: number) {
  return {
    queryKey: queryKeys.admin.bot(id),
    queryFn: () => getBot(id),
  };
}

export function useAdminBot(id: number, enabled = true) {
  return useQuery({
    ...adminBotQuery(id),
    enabled: enabled && Number.isInteger(id),
  });
}

export function adminLogsQuery(params: ListLogsParams = {}) {
  return {
    queryKey: queryKeys.admin.logs(params),
    queryFn: () => listLogs(params),
  };
}

export function useAdminLogs(
  params: ListLogsParams = {},
  options: { refetchInterval?: number } = {},
) {
  return useQuery({
    ...adminLogsQuery(params),
    refetchInterval: options.refetchInterval,
  });
}

export function useAdminBillingRates() {
  return useQuery({
    queryKey: queryKeys.admin.billing.rates,
    queryFn: listBillingRates,
  });
}

export function useAdminDepositMethods() {
  return useQuery({
    queryKey: queryKeys.admin.billing.depositMethods,
    queryFn: listDepositMethods,
  });
}

export function useAdminBotPrice() {
  return useQuery({
    queryKey: queryKeys.admin.billing.botPrice,
    queryFn: getBotPrice,
  });
}

export function useAdminBillingDeposits(
  params: { status?: string; userId?: string; limit?: number } = {},
) {
  return useQuery({
    queryKey: queryKeys.admin.billing.deposits(params),
    queryFn: () => listBillingDeposits(params),
  });
}

export function useAdminTools(params: ListExtraToolsParams = {}) {
  return useQuery({
    queryKey: queryKeys.admin.tools(params),
    queryFn: () => listTools(params),
  });
}

export function useAdminTool(id: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.admin.tool(id),
    queryFn: () => getTool(id),
    enabled: enabled && Boolean(id),
  });
}

export function useAdminNonecapSetting() {
  return useQuery({
    queryKey: queryKeys.admin.settings.nonecap,
    queryFn: getNonecapSetting,
  });
}
