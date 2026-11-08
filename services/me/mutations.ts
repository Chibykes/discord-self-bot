import { useMutation, useQueryClient } from "@tanstack/react-query";
import { scheduleBotStatusRefresh } from "@/lib/bot-action-toast";
import {
  createMyBot,
  createMyDeposit,
  pauseMyBot,
  renewMyBot,
  restartMyBot,
  startMyBot,
  stopMyBot,
  updateMyBot,
  verifyMyDeposit,
  type UserBotAction,
} from "@/services/me";
import type { CreateBotRequest, UpdateBotRequest } from "@/services/admin/types";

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
