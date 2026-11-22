import { useMutation, useQueryClient } from "@tanstack/react-query";
import { scheduleBotStatusRefresh } from "@/lib/bot-action-toast";
import {
  adjustUserBalance,
  createBot,
  createDepositMethod,
  createTool,
  createToolAttachment,
  createUser,
  deleteBillingRate,
  deleteBot,
  deleteDepositMethod,
  deleteToolAttachment,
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
  updateTool,
  updateToolAttachment,
  updateUser,
  upsertBillingRate,
} from "@/services/admin";
import queryKeys from "@/services/query-keys";
import type {
  BotStatusAction,
  CreateBotRequest,
  CreateUserRequest,
  UpdateBotRequest,
  UpdateUserRequest,
} from "@/services/admin/types";
import type {
  CreateAttachmentRequest,
  CreateExtraToolRequest,
  UpdateAttachmentRequest,
  UpdateExtraToolRequest,
} from "@/services/extra-tools/types";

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

export function useCreateTool() {
  const invalidate = useAdminInvalidator();
  return useMutation({
    mutationFn: (input: CreateExtraToolRequest) => createTool(input),
    onSettled: invalidate,
  });
}

export function useUpdateTool() {
  const invalidate = useAdminInvalidator();
  return useMutation({
    mutationFn: ({ id, ...input }: UpdateExtraToolRequest & { id: string }) =>
      updateTool(id, input),
    onSettled: (data) => {
      if (data?.queuedBotIds?.length) scheduleBotStatusRefresh(invalidate);
      else invalidate();
    },
  });
}

export function useCreateToolAttachment() {
  const invalidate = useAdminInvalidator();
  return useMutation({
    mutationFn: ({
      toolId,
      ...input
    }: CreateAttachmentRequest & { toolId: string }) =>
      createToolAttachment(toolId, input),
    onSettled: (data) => {
      if (data?.queued) scheduleBotStatusRefresh(invalidate);
      else invalidate();
    },
  });
}

export function useUpdateToolAttachment() {
  const invalidate = useAdminInvalidator();
  return useMutation({
    mutationFn: ({
      toolId,
      attachmentId,
      ...input
    }: UpdateAttachmentRequest & { toolId: string; attachmentId: string }) =>
      updateToolAttachment(toolId, attachmentId, input),
    onSettled: (data) => {
      if (data?.queued) scheduleBotStatusRefresh(invalidate);
      else invalidate();
    },
  });
}

export function useDeleteToolAttachment() {
  const invalidate = useAdminInvalidator();
  return useMutation({
    mutationFn: ({
      toolId,
      attachmentId,
    }: {
      toolId: string;
      attachmentId: string;
    }) => deleteToolAttachment(toolId, attachmentId),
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
