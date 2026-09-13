import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  createBot,
  createUser,
  deleteBot,
  disableBot,
  enableBot,
  startBot,
  stopBot,
  updateBot,
  updateUser,
} from "@/services/admin";
import queryKeys from "@/services/query-keys";
import type {
  BotStatusAction,
  CreateBotRequest,
  CreateUserRequest,
  UpdateBotRequest,
  UpdateUserRequest,
} from "@/services/admin/types";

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
    onSuccess: invalidate,
  });
}

export function useUpdateBot() {
  const invalidate = useAdminInvalidator();
  return useMutation({
    mutationFn: ({ id, ...input }: UpdateBotRequest & { id: number }) =>
      updateBot(id, input),
    onSuccess: invalidate,
  });
}

export function useSetBotStatus() {
  const invalidate = useAdminInvalidator();
  return useMutation({
    mutationFn: ({ id, action }: { id: number; action: BotStatusAction }) => {
      if (action === "start") return startBot(id);
      if (action === "stop") return stopBot(id);
      if (action === "enable") return enableBot(id);
      return disableBot(id);
    },
    onSuccess: invalidate,
  });
}

export function useDeleteBot() {
  const invalidate = useAdminInvalidator();
  return useMutation({
    mutationFn: (id: number) => deleteBot(id),
    onSuccess: invalidate,
  });
}
