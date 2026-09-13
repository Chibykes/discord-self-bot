import "server-only";

import { NextResponse } from "next/server";
import { AdminServiceError } from "@/server/types";
import type {
  ApiFailure,
  ApiFieldError,
  ApiSuccess,
} from "@/server/types/http";
import { AppLogger } from "@/server/utils/logger";

export class HttpResponse {
  static json<T>(
    status: number,
    data: T,
    message = HttpResponse.successMessage(status)
  ) {
    const body: ApiSuccess<T> = {
      status,
      success: true,
      data,
      message,
    };
    return NextResponse.json(body, { status });
  }

  static error(status: number, message: string, errors?: ApiFieldError[]) {
    const body: ApiFailure = {
      status,
      success: false,
      errors: errors?.length ? errors : [{ field: "", message }],
      message,
    };
    return NextResponse.json(body, { status });
  }

  static unauthorized(message = "Unauthorized") {
    return this.error(401, message);
  }

  static async send<T>(
    status: number,
    work: () => Promise<T>,
    message?: string
  ) {
    try {
      const data = await work();
      if (status === 204) return this.json(200, null, message ?? "Deleted");
      return this.json(status, data, message);
    } catch (error) {
      if (error instanceof AdminServiceError) {
        return this.error(error.status, error.message);
      }

      AppLogger.error("Request failed", { error });
      return this.error(500, "Internal server error");
    }
  }

  private static successMessage(status: number) {
    if (status === 201) return "Created";
    return "Request successful";
  }
}
