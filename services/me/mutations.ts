import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  createMyBot,
  pauseMyBot,
  startMyBot,
  stopMyBot,
  updateMyBot,
  type UserBotAction,
} from "@/services/me";
import type { CreateBotRequest, UpdateBotRequest } from "@/services/admin/types";
import queryKeys from "@/services/query-keys";

function useMeInvalidator() {
  const queryClient = useQueryClient();
  return () =>
    queryClient.invalidateQueries({
      predicate: (query) => query.queryKey[0] === "me",
    });
}

export function useCreateMyBot() {
  const invalidate = useMeInvalidator();
  return useMutation({
    mutationFn: (input: Omit<CreateBotRequest, "userId">) => createMyBot(input),
    onSettled: invalidate,
  });
}

export function useUpdateMyBot() {
  const invalidate = useMeInvalidator();
  return useMutation({
    mutationFn: ({ id, ...input }: Omit<UpdateBotRequest, "userId"> & { id: number }) =>
      updateMyBot(id, input),
    onSettled: invalidate,
  });
}

export function useSetMyBotStatus() {
  const invalidate = useMeInvalidator();
  return useMutation({
    mutationFn: ({ id, action }: { id: number; action: UserBotAction }) => {
      if (action === "start") return startMyBot(id);
      if (action === "pause") return pauseMyBot(id);
      return stopMyBot(id);
    },
    onSuccess: invalidate,
  });
}
