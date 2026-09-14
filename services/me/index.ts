import { api } from "@/lib/api";
import type { ApiSuccess } from "@/server/types/http";
import type {
  BotDetailResponse,
  BotResponse,
  BotsResponse,
  CreateBotRequest,
  ListBotsParams,
  ListLogsParams,
  LogsResponse,
  MeResponse,
  UpdateBotRequest,
} from "@/services/admin/types";
import routes from "@/services/routes";

export type UserBotAction = "start" | "pause" | "stop";

export async function getMe() {
  const response = await api.get<ApiSuccess<MeResponse>>(routes.me);
  return response.data.data;
}

export async function listMyBots(params: ListBotsParams = {}) {
  const response = await api.get<ApiSuccess<BotsResponse>>(routes.meBots.bots, {
    params,
  });
  return response.data.data;
}

export async function getMyBot(id: number) {
  const response = await api.get<ApiSuccess<BotDetailResponse>>(routes.meBots.bot(id));
  return response.data.data;
}

export async function createMyBot(input: Omit<CreateBotRequest, "userId">) {
  const response = await api.post<ApiSuccess<BotResponse>>(routes.meBots.bots, input);
  return response.data.data;
}

export async function updateMyBot(id: number, input: Omit<UpdateBotRequest, "userId">) {
  const response = await api.patch<ApiSuccess<BotDetailResponse>>(
    routes.meBots.bot(id),
    input,
  );
  return response.data.data;
}

export async function startMyBot(id: number) {
  const response = await api.post<ApiSuccess<BotResponse>>(routes.meBots.botStart(id));
  return response.data.data;
}

export async function pauseMyBot(id: number) {
  const response = await api.post<ApiSuccess<BotResponse>>(routes.meBots.botPause(id));
  return response.data.data;
}

export async function stopMyBot(id: number) {
  const response = await api.post<ApiSuccess<BotResponse>>(routes.meBots.botStop(id));
  return response.data.data;
}

export async function listMyLogs(params: ListLogsParams = {}) {
  const response = await api.get<ApiSuccess<LogsResponse>>(routes.meBots.logs, {
    params,
  });
  return response.data.data;
}
