import { useMutation, useQueryClient } from "@tanstack/react-query";
import { scheduleBotStatusRefresh } from "@/lib/bot-action-toast";
import {
  createMyBot,
  createMyDeposit,
  createMyTool,
  createMyToolAttachment,
  deleteMyToolAttachment,
  pauseMyBot,
  renewMyBot,
  restartMyBot,
  startMyBot,
  stopMyBot,
  updateMyBot,
  updateMyTool,
  updateMyToolAttachment,
  verifyMyDeposit,
  type UserBotAction,
} from "@/services/me";
import type { CreateBotRequest, UpdateBotRequest } from "@/services/admin/types";
import type {
  CreateAttachmentRequest,
  CreateExtraToolRequest,
  UpdateAttachmentRequest,
  UpdateExtraToolRequest,
} from "@/services/extra-tools/types";

function useMeInvalidator() {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries({
      predicate: (query) => query.queryKey[0] === "me",
    });
}

export function useCreateMyDeposit() {
  const invalidate = useMeInvalidator();
  return useMutation({
    mutationFn: (input: { methodId: string; fiatAmount: number }) =>
      createMyDeposit(input),
    onSettled: invalidate,
  });
}

export function useVerifyMyDeposit() {
  const invalidate = useMeInvalidator();
  return useMutation({
    mutationFn: (input: { reference: string }) => verifyMyDeposit(input),
    onSettled: invalidate,
  });
}

export function useRenewMyBot() {
  const invalidate = useMeInvalidator();
  return useMutation({
    mutationFn: (id: number) => renewMyBot(id),
    onSettled: invalidate,
  });
}

export function useCreateMyBot() {
  const invalidate = useMeInvalidator();
  return useMutation({
    mutationFn: (input: Omit<CreateBotRequest, "userId">) => createMyBot(input),
    onSettled: (data) => {
      if (data?.queued) scheduleBotStatusRefresh(invalidate);
      else invalidate();
    },
  });
}

export function useUpdateMyBot() {
  const invalidate = useMeInvalidator();
  return useMutation({
    mutationFn: ({ id, ...input }: Omit<UpdateBotRequest, "userId"> & { id: number }) =>
      updateMyBot(id, input),
    onSettled: (data) => {
      if (data?.queued) scheduleBotStatusRefresh(invalidate);
      else invalidate();
    },
  });
}

export function useSetMyBotStatus() {
  const invalidate = useMeInvalidator();
  return useMutation({
    mutationFn: ({ id, action }: { id: number; action: UserBotAction }) => {
      if (action === "start") return startMyBot(id);
      if (action === "pause") return pauseMyBot(id);
      if (action === "restart") return restartMyBot(id);
      return stopMyBot(id);
    },
    onSuccess: (data) => {
      if (data.queued) scheduleBotStatusRefresh(invalidate);
      else invalidate();
    },
  });
}

export function useCreateMyTool() {
  const invalidate = useMeInvalidator();
  return useMutation({
    mutationFn: (input: CreateExtraToolRequest) => createMyTool(input),
    onSettled: invalidate,
  });
}

export function useUpdateMyTool() {
  const invalidate = useMeInvalidator();
  return useMutation({
    mutationFn: ({ id, ...input }: UpdateExtraToolRequest & { id: string }) =>
      updateMyTool(id, input),
    onSettled: (data) => {
      if (data?.queuedBotIds?.length) scheduleBotStatusRefresh(invalidate);
      else invalidate();
    },
  });
}

export function useCreateMyToolAttachment() {
  const invalidate = useMeInvalidator();
  return useMutation({
    mutationFn: ({
      toolId,
      ...input
    }: CreateAttachmentRequest & { toolId: string }) =>
      createMyToolAttachment(toolId, input),
    onSettled: (data) => {
      if (data?.queued) scheduleBotStatusRefresh(invalidate);
      else invalidate();
    },
  });
}

export function useUpdateMyToolAttachment() {
  const invalidate = useMeInvalidator();
  return useMutation({
    mutationFn: ({
      toolId,
      attachmentId,
      ...input
    }: UpdateAttachmentRequest & { toolId: string; attachmentId: string }) =>
      updateMyToolAttachment(toolId, attachmentId, input),
    onSettled: (data) => {
      if (data?.queued) scheduleBotStatusRefresh(invalidate);
      else invalidate();
    },
  });
}

export function useDeleteMyToolAttachment() {
  const invalidate = useMeInvalidator();
  return useMutation({
    mutationFn: ({
      toolId,
      attachmentId,
    }: {
      toolId: string;
      attachmentId: string;
    }) => deleteMyToolAttachment(toolId, attachmentId),
    onSettled: (data) => {
      if (data?.queued) scheduleBotStatusRefresh(invalidate);
      else invalidate();
    },
  });
}
