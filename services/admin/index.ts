import { api } from "@/lib/api";
import type { ApiSuccess } from "@/server/types/http";
import routes from "@/services/routes";
import type {
  AdminOverview,
  BotDetailResponse,
  BotResponse,
  BotsResponse,
  CreateBotRequest,
  CreateUserRequest,
  ListBotsParams,
  ListLogsParams,
  ListUsersParams,
  LogsResponse,
  UpdateBotRequest,
  UpdateUserRequest,
  UserResponse,
  UsersResponse,
} from "@/services/admin/types";

export async function getOverview() {
  const response = await api.get<ApiSuccess<AdminOverview>>(routes.admin.overview);
  return response.data.data;
}

export async function listUsers(params: ListUsersParams = {}) {
  const response = await api.get<ApiSuccess<UsersResponse>>(routes.admin.users, {
    params,
  });
  return response.data.data;
}

export async function createUser(input: CreateUserRequest) {
  const response = await api.post<ApiSuccess<UserResponse>>(routes.admin.users, input);
  return response.data.data;
}

export async function updateUser(id: string, input: UpdateUserRequest) {
  const response = await api.patch<ApiSuccess<UserResponse>>(routes.admin.user(id), input);
  return response.data.data;
}

export async function listBots(params: ListBotsParams = {}) {
  const response = await api.get<ApiSuccess<BotsResponse>>(routes.admin.bots, {
    params,
  });
  return response.data.data;
}

export async function getBot(id: number) {
  const response = await api.get<ApiSuccess<BotDetailResponse>>(routes.admin.bot(id));
  return response.data.data;
}

export async function createBot(input: CreateBotRequest) {
  const response = await api.post<ApiSuccess<BotResponse>>(routes.admin.bots, input);
  return response.data.data;
}

export async function updateBot(id: number, input: UpdateBotRequest) {
  const response = await api.patch<ApiSuccess<BotDetailResponse>>(
    routes.admin.bot(id),
    input,
  );
  return response.data.data;
}

export async function startBot(id: number) {
  const response = await api.post<ApiSuccess<BotResponse>>(routes.admin.botStart(id));
  return response.data.data;
}

export async function stopBot(id: number) {
  const response = await api.post<ApiSuccess<BotResponse>>(routes.admin.botStop(id));
  return response.data.data;
}

export async function disableBot(id: number) {
  const response = await api.post<ApiSuccess<BotResponse>>(routes.admin.botDisable(id));
  return response.data.data;
}

export async function enableBot(id: number) {
  const response = await api.post<ApiSuccess<BotResponse>>(routes.admin.botEnable(id));
  return response.data.data;
}

export async function deleteBot(id: number) {
  const response = await api.delete<ApiSuccess<null>>(routes.admin.bot(id));
  return response.data.data;
}

export async function listLogs(params: ListLogsParams = {}) {
  const response = await api.get<ApiSuccess<LogsResponse>>(routes.admin.logs, {
    params,
  });
  return response.data.data;
}
