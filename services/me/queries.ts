import { useQuery } from "@tanstack/react-query";
import {
  getMe,
  getMyBilling,
  getMyBot,
  getMyTool,
  getMyWallet,
  listMyBots,
  listMyLogs,
  listMyTools,
} from "@/services/me";
import type { ListBotsParams, ListLogsParams } from "@/services/admin/types";
import type { ListExtraToolsParams } from "@/services/extra-tools/types";
import queryKeys from "@/services/query-keys";

export function meQuery() {
  return {
    queryKey: queryKeys.me,
    queryFn: getMe,
  };
}

export function useMe() {
  return useQuery(meQuery());
}

export function useMyWallet() {
  return useQuery({
    queryKey: queryKeys.meWallet,
    queryFn: getMyWallet,
  });
}

export function useMyBilling() {
  return useQuery({
    queryKey: queryKeys.meBilling,
    queryFn: getMyBilling,
  });
}

export function useMyBots(params: ListBotsParams = {}) {
  return useQuery({
    queryKey: queryKeys.meBots(params),
    queryFn: () => listMyBots(params),
  });
}

export function useMyBot(id: number, enabled = true) {
  return useQuery({
    queryKey: queryKeys.meBot(id),
    queryFn: () => getMyBot(id),
    enabled: enabled && Number.isInteger(id),
  });
}

export function useMyLogs(
  params: ListLogsParams = {},
  options: { refetchInterval?: number } = {},
) {
  return useQuery({
    queryKey: queryKeys.meLogs(params),
    queryFn: () => listMyLogs(params),
    refetchInterval: options.refetchInterval,
  });
}

export function useMyTools(params: ListExtraToolsParams = {}) {
  return useQuery({
    queryKey: queryKeys.meTools(params),
    queryFn: () => listMyTools(params),
  });
}

export function useMyTool(id: string, enabled = true) {
  return useQuery({
    queryKey: queryKeys.meTool(id),
    queryFn: () => getMyTool(id),
    enabled: enabled && Boolean(id),
  });
}
