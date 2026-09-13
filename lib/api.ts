import axios, { type AxiosError } from "axios";
import type { ApiFailure, ApiFieldError } from "@/server/types/http";

export class ApiError extends Error {
  readonly status: number;
  readonly errors: ApiFieldError[];

  constructor(status: number, message: string, errors: ApiFieldError[] = []) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.errors = errors.length ? errors : [{ field: "", message }];
  }
}

export const api = axios.create({
  baseURL: "/api/v1",
  timeout: 20_000,
  withCredentials: true,
  headers: { Accept: "application/json" },
});

api.interceptors.response.use(
  (response) => {
    const body = response.data;
    if (isFailure(body)) {
      return Promise.reject(new ApiError(body.status, body.message, body.errors));
    }
    return response;
  },
  (error: AxiosError<ApiFailure>) => {
    const body = error.response?.data;
    if (isFailure(body)) {
      return Promise.reject(new ApiError(body.status, body.message, body.errors));
    }

    const status = error.response?.status ?? 0;
    const message = error.message || "Request failed";
    return Promise.reject(new ApiError(status, message));
  },
);

function isFailure(body: unknown): body is ApiFailure {
  return (
    typeof body === "object" &&
    body !== null &&
    "success" in body &&
    body.success === false &&
    "message" in body &&
    typeof body.message === "string"
  );
}
