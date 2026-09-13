import "server-only";

import { NextResponse } from "next/server";
import { AdminServiceError } from "@/server/types";
import { AppLogger } from "@/server/utils/logger";

export class Http {
  static json(status: number, data: unknown) {
    return NextResponse.json(data, { status });
  }

  static empty(status = 204) {
    return new NextResponse(null, { status });
  }

  static error(status: number, message: string) {
    return NextResponse.json({ error: message }, { status });
  }

  static unauthorized(message = "Unauthorized") {
    return this.error(401, message);
  }

  static async send(status: number, work: () => Promise<unknown>) {
    try {
      const data = await work();
      if (status === 204) return this.empty(204);
      return this.json(status, data);
    } catch (error) {
      if (error instanceof AdminServiceError) {
        return this.error(error.status, error.message);
      }

      AppLogger.error("Request failed", { error });
      return this.error(500, "Internal server error");
    }
  }
}
