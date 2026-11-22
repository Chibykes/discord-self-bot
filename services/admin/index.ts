import type { ApiSuccess } from "@/server/types/http";
import routes from "@/services/routes";
import type {
  AdminDeposit,
  AdminOverview,
  BotDetailResponse,
  BotPrice,
  BotResponse,
  BotsResponse,
  CreateBotRequest,
  CreateUserRequest,
  CurrencyRate,
  DepositMethod,
  ListBotsParams,
  ListLogsParams,
  ListUsersParams,
  LogsResponse,
  UpdateBotRequest,
  UpdateUserRequest,
  UserResponse,
  UsersResponse,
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
import { api } from "@/lib/api";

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

export async function restartBot(id: number) {
  const response = await api.post<ApiSuccess<BotResponse>>(
    routes.admin.botRestart(id),
  );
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

export async function listBillingRates() {
  const response = await api.get<ApiSuccess<{ rates: CurrencyRate[] }>>(
    routes.admin.billing.rates,
  );
  return response.data.data;
}

export async function upsertBillingRate(input: {
  code: string;
  creditsPerUnit: number;
  isActive?: boolean;
}) {
  const response = await api.post<ApiSuccess<{ rate: CurrencyRate }>>(
    routes.admin.billing.rates,
    input,
  );
  return response.data.data;
}

export async function updateBillingRate(
  code: string,
  input: { creditsPerUnit?: number; isActive?: boolean },
) {
  const response = await api.patch<ApiSuccess<{ rate: CurrencyRate }>>(
    routes.admin.billing.rate(code),
    input,
  );
  return response.data.data;
}

export async function deleteBillingRate(code: string) {
  const response = await api.delete<ApiSuccess<null>>(routes.admin.billing.rate(code));
  return response.data.data;
}

export async function listDepositMethods() {
  const response = await api.get<ApiSuccess<{ methods: DepositMethod[] }>>(
    routes.admin.billing.depositMethods,
  );
  return response.data.data;
}

export async function createDepositMethod(input: {
  name: string;
  provider?: string;
  fiatCode: string;
  isEnabled?: boolean;
  sortOrder?: number;
}) {
  const response = await api.post<ApiSuccess<{ method: DepositMethod }>>(
    routes.admin.billing.depositMethods,
    input,
  );
  return response.data.data;
}

export async function updateDepositMethod(
  id: string,
  input: {
    name?: string;
    fiatCode?: string;
    isEnabled?: boolean;
    sortOrder?: number;
  },
) {
  const response = await api.patch<ApiSuccess<{ method: DepositMethod }>>(
    routes.admin.billing.depositMethod(id),
    input,
  );
  return response.data.data;
}

export async function deleteDepositMethod(id: string) {
  const response = await api.delete<ApiSuccess<null>>(
    routes.admin.billing.depositMethod(id),
  );
  return response.data.data;
}

export async function getBotPrice() {
  const response = await api.get<ApiSuccess<{ botPrice: BotPrice }>>(
    routes.admin.billing.botPrice,
  );
  return response.data.data;
}

export async function updateBotPrice(input: {
  creditsPerPeriod?: number;
  periodDays?: number;
}) {
  const response = await api.patch<ApiSuccess<{ botPrice: BotPrice }>>(
    routes.admin.billing.botPrice,
    input,
  );
  return response.data.data;
}

export async function listBillingDeposits(params: {
  status?: string;
  userId?: string;
  limit?: number;
} = {}) {
  const response = await api.get<ApiSuccess<{ deposits: AdminDeposit[] }>>(
    routes.admin.billing.deposits,
    { params },
  );
  return response.data.data;
}

export async function adjustUserBalance(input: {
  userId: string;
  amount: number;
  note?: string;
}) {
  const response = await api.post<
    ApiSuccess<{ balance: number; ledgerId: string }>
  >(routes.admin.billing.adjust, input);
  return response.data.data;
}

export type NonecapSetting = {
  key: string;
  hasValue: boolean;
  maskedValue: string | null;
  source: "database" | "env" | "none";
  updatedAt: string | null;
};

export async function getNonecapSetting() {
  const response = await api.get<ApiSuccess<{ setting: NonecapSetting }>>(
    routes.admin.settings.nonecap,
  );
  return response.data.data;
}

export async function updateNonecapSetting(input: { apiKey: string }) {
  const response = await api.patch<ApiSuccess<{ setting: NonecapSetting }>>(
    routes.admin.settings.nonecap,
    input,
  );
  return response.data.data;
}

export async function listTools(params: ListExtraToolsParams = {}) {
  const response = await api.get<ApiSuccess<{ tools: ExtraTool[] }>>(
    routes.admin.tools.tools,
    { params },
  );
  return response.data.data;
}

export async function getTool(id: string) {
  const response = await api.get<ApiSuccess<{ tool: ExtraTool }>>(
    routes.admin.tools.tool(id),
  );
  return response.data.data;
}

export async function createTool(input: CreateExtraToolRequest) {
  const response = await api.post<ApiSuccess<{ tool: ExtraTool }>>(
    routes.admin.tools.tools,
    input,
  );
  return response.data.data;
}

export async function updateTool(id: string, input: UpdateExtraToolRequest) {
  const response = await api.patch<
    ApiSuccess<{ tool: ExtraTool; queuedBotIds: number[] }>
  >(routes.admin.tools.tool(id), input);
  return response.data.data;
}

export async function createToolAttachment(
  toolId: string,
  input: CreateAttachmentRequest,
) {
  const response = await api.post<
    ApiSuccess<{ attachment: ExtraToolAttachment; queued: boolean }>
  >(routes.admin.tools.attachments(toolId), input);
  return response.data.data;
}

export async function updateToolAttachment(
  toolId: string,
  attachmentId: string,
  input: UpdateAttachmentRequest,
) {
  const response = await api.patch<
    ApiSuccess<{ attachment: ExtraToolAttachment; queued: boolean }>
  >(routes.admin.tools.attachment(toolId, attachmentId), input);
  return response.data.data;
}

export async function deleteToolAttachment(
  toolId: string,
  attachmentId: string,
) {
  const response = await api.delete<ApiSuccess<{ queued: boolean }>>(
    routes.admin.tools.attachment(toolId, attachmentId),
  );
  return response.data.data;
}
