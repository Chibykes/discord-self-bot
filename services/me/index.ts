import { api } from "@/lib/api";
import type { ApiSuccess } from "@/server/types/http";
import type {
  BillingResponse,
  BotDetailResponse,
  BotResponse,
  BotsResponse,
  CreateBotRequest,
  DepositInit,
  ListBotsParams,
  ListLogsParams,
  LogsResponse,
  MeResponse,
  UpdateBotRequest,
  WalletResponse,
} from "@/services/admin/types";
import type {
  CreateAttachmentRequest,
  CreateExtraToolRequest,
  ExtraTool,
  ExtraToolAttachment,
  ListExtraToolsParams,
  UpdateAttachmentRequest,
  UpdateExtraToolRequest,
} from "@/services/extra-tools/types";
import routes from "@/services/routes";

export type UserBotAction = "start" | "pause" | "stop" | "restart";

export async function getMe() {
  const response = await api.get<ApiSuccess<MeResponse>>(routes.me);
  return response.data.data;
}

export async function getMyWallet() {
  const response = await api.get<ApiSuccess<WalletResponse>>(routes.meWallet);
  return response.data.data;
}

export async function getMyBilling() {
  const response = await api.get<ApiSuccess<BillingResponse>>(routes.meBilling);
  return response.data.data;
}

export async function createMyDeposit(input: { methodId: string; fiatAmount: number }) {
  const response = await api.post<ApiSuccess<{ deposit: DepositInit }>>(
    routes.meDeposits,
    input,
  );
  return response.data.data;
}

export async function verifyMyDeposit(input: { reference: string }) {
  const response = await api.post<
    ApiSuccess<{
      deposit: {
        ok: true;
        status: "success";
        credited: number;
        reference: string;
        balance: number;
        alreadyCredited: boolean;
      };
    }>
  >(routes.meDepositsVerify, input);
  return response.data.data;
}

export async function renewMyBot(id: number) {
  const response = await api.post<ApiSuccess<BotDetailResponse>>(
    routes.meBots.botRenew(id),
  );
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

export async function restartMyBot(id: number) {
  const response = await api.post<ApiSuccess<BotResponse>>(
    routes.meBots.botRestart(id),
  );
  return response.data.data;
}

export async function listMyLogs(params: ListLogsParams = {}) {
  const response = await api.get<ApiSuccess<LogsResponse>>(routes.meBots.logs, {
    params,
  });
  return response.data.data;
}

export async function listMyTools(params: ListExtraToolsParams = {}) {
  const response = await api.get<ApiSuccess<{ tools: ExtraTool[] }>>(
    routes.meTools.tools,
    { params },
  );
  return response.data.data;
}

export async function getMyTool(id: string) {
  const response = await api.get<ApiSuccess<{ tool: ExtraTool }>>(
    routes.meTools.tool(id),
  );
  return response.data.data;
}

export async function createMyTool(input: CreateExtraToolRequest) {
  const response = await api.post<ApiSuccess<{ tool: ExtraTool }>>(
    routes.meTools.tools,
    input,
  );
  return response.data.data;
}

export async function updateMyTool(id: string, input: UpdateExtraToolRequest) {
  const response = await api.patch<
    ApiSuccess<{ tool: ExtraTool; queuedBotIds: number[] }>
  >(routes.meTools.tool(id), input);
  return response.data.data;
}

export async function createMyToolAttachment(
  toolId: string,
  input: CreateAttachmentRequest,
) {
  const response = await api.post<
    ApiSuccess<{ attachment: ExtraToolAttachment; queued: boolean }>
  >(routes.meTools.attachments(toolId), input);
  return response.data.data;
}

export async function updateMyToolAttachment(
  toolId: string,
  attachmentId: string,
  input: UpdateAttachmentRequest,
) {
  const response = await api.patch<
    ApiSuccess<{ attachment: ExtraToolAttachment; queued: boolean }>
  >(routes.meTools.attachment(toolId, attachmentId), input);
  return response.data.data;
}

export async function deleteMyToolAttachment(
  toolId: string,
  attachmentId: string,
) {
  const response = await api.delete<ApiSuccess<{ queued: boolean }>>(
    routes.meTools.attachment(toolId, attachmentId),
  );
  return response.data.data;
}
