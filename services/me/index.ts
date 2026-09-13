import { api } from "@/lib/api";
import type { ApiSuccess } from "@/server/types/http";
import routes from "@/services/routes";
import type { MeResponse } from "@/services/admin/types";

export async function getMe() {
  const response = await api.get<ApiSuccess<MeResponse>>(routes.me);
  return response.data.data;
}
