import { useMutation, useQueryClient } from "@tanstack/react-query";
import { scheduleBotStatusRefresh } from "@/lib/bot-action-toast";
import {
  adjustUserBalance,
  clearLogs,
  createBot,
  createDepositMethod,
  createUser,
  deleteBillingRate,
  deleteBot,
  deleteDepositMethod,
  disableBot,
  enableBot,
  restartBot,
  startBot,
  stopBot,
  updateBillingRate,
  updateBot,
  updateBotPrice,
  updateDepositMethod,
  updateNonecapSetting,
  updateUser,
  upsertBillingRate,
  upsertBotAction,
} from "@/services/admin";
import queryKeys from "@/services/query-keys";
import type {
  BotStatusAction,
  CreateBotRequest,
  CreateUserRequest,
  UpdateBotRequest,
  UpdateUserRequest,
} from "@/services/admin/types";
import type { ActionKind, UpsertBotActionRequest } from "@/services/actions/types";

function useAdminInvalidator() {
  const queryClient = useQueryClient();
  return () => queryClient.invalidateQueries({ queryKey: queryKeys.admin.all });
}

export function useCreateUser() {
  const invalidate = useAdminInvalidator();
  return useMutation({
    mutationFn: (input: CreateUserRequest) => createUser(input),
    onSuccess: invalidate,
  });
}

export function useUpdateUser() {
  const invalidate = useAdminInvalidator();
  return useMutation({
    mutationFn: ({ id, ...input }: UpdateUserRequest & { id: string }) =>
      updateUser(id, input),
    onSuccess: invalidate,
  });
}

export function useCreateBot() {
  const invalidate = useAdminInvalidator();
  return useMutation({
    mutationFn: (input: CreateBotRequest) => createBot(input),
    onSettled: (data) => {
      if (data?.queued) scheduleBotStatusRefresh(invalidate);
      else invalidate();
    },
  });
}

export function useUpdateBot() {
  const invalidate = useAdminInvalidator();
  return useMutation({
    mutationFn: ({ id, ...input }: UpdateBotRequest & { id: number }) =>
      updateBot(id, input),
    onSettled: (data) => {
      if (data?.queued) scheduleBotStatusRefresh(invalidate);
      else invalidate();
    },
  });
}

export function useSetBotStatus() {
  const invalidate = useAdminInvalidator();
  return useMutation({
    mutationFn: ({ id, action }: { id: number; action: BotStatusAction }) => {
      if (action === "start") return startBot(id);
      if (action === "stop") return stopBot(id);
      if (action === "restart") return restartBot(id);
      if (action === "enable") return enableBot(id);
      return disableBot(id);
    },
    onSuccess: (data) => {
      if (data.queued) scheduleBotStatusRefresh(invalidate);
      else invalidate();
    },
  });
}

export function useDeleteBot() {
  const invalidate = useAdminInvalidator();
  return useMutation({
    mutationFn: (id: number) => deleteBot(id),
    onSuccess: invalidate,
  });
}

export function useClearLogs() {
  const invalidate = useAdminInvalidator();
  return useMutation({
    mutationFn: (botId?: number) => clearLogs(botId),
    onSuccess: invalidate,
  });
}

export function useUpsertBillingRate() {
  const invalidate = useAdminInvalidator();
  return useMutation({
    mutationFn: (input: {
      code: string;
      creditsPerUnit: number;
      isActive?: boolean;
    }) => upsertBillingRate(input),
    onSuccess: invalidate,
  });
}

export function useUpdateBillingRate() {
  const invalidate = useAdminInvalidator();
  return useMutation({
    mutationFn: ({
      code,
      ...input
    }: {
      code: string;
      creditsPerUnit?: number;
      isActive?: boolean;
    }) => updateBillingRate(code, input),
    onSuccess: invalidate,
  });
}

export function useDeleteBillingRate() {
  const invalidate = useAdminInvalidator();
  return useMutation({
    mutationFn: (code: string) => deleteBillingRate(code),
    onSuccess: invalidate,
  });
}

export function useCreateDepositMethod() {
  const invalidate = useAdminInvalidator();
  return useMutation({
    mutationFn: (input: {
      name: string;
      provider?: string;
      fiatCode: string;
      isEnabled?: boolean;
      sortOrder?: number;
    }) => createDepositMethod(input),
    onSuccess: invalidate,
  });
}

export function useUpdateDepositMethod() {
  const invalidate = useAdminInvalidator();
  return useMutation({
    mutationFn: ({
      id,
      ...input
    }: {
      id: string;
      name?: string;
      fiatCode?: string;
      isEnabled?: boolean;
      sortOrder?: number;
    }) => updateDepositMethod(id, input),
    onSuccess: invalidate,
  });
}

export function useDeleteDepositMethod() {
  const invalidate = useAdminInvalidator();
  return useMutation({
    mutationFn: (id: string) => deleteDepositMethod(id),
    onSuccess: invalidate,
  });
}

export function useUpdateBotPrice() {
  const invalidate = useAdminInvalidator();
  return useMutation({
    mutationFn: (input: { creditsPerPeriod?: number; periodDays?: number }) =>
      updateBotPrice(input),
    onSuccess: invalidate,
  });
}

export function useAdjustUserBalance() {
  const invalidate = useAdminInvalidator();
  return useMutation({
    mutationFn: (input: { userId: string; amount: number; note?: string }) =>
      adjustUserBalance(input),
    onSuccess: invalidate,
  });
}

export function useUpsertBotAction() {
  const invalidate = useAdminInvalidator();
  return useMutation({
    mutationFn: ({
      botId,
      kind,
      ...input
    }: UpsertBotActionRequest & { botId: number; kind: ActionKind }) =>
      upsertBotAction(botId, kind, input),
    onSettled: (data) => {
      if (data?.queued) scheduleBotStatusRefresh(invalidate);
      else invalidate();
    },
  });
}

export function useUpdateNonecapSetting() {
  const invalidate = useAdminInvalidator();
  return useMutation({
    mutationFn: (input: { apiKey: string }) => updateNonecapSetting(input),
    onSettled: invalidate,
  });
}
