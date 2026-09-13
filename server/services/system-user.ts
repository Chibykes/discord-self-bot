import "server-only";

import { SYSTEM_USER_EMAIL, SYSTEM_USER_NAME } from "@/server/constants";
import prisma from "@/server/lib/prisma";
import { AdminUtils } from "@/server/utils/admin";

export class SystemUser {
  static async ensure() {
    const existing = await prisma.user.findUnique({
      where: { email: SYSTEM_USER_EMAIL },
    });
    if (existing) return existing;

    try {
      return await prisma.user.create({
        data: {
          name: SYSTEM_USER_NAME,
          email: SYSTEM_USER_EMAIL,
          isSystem: true,
        },
      });
    } catch (error) {
      if (!AdminUtils.isUniqueConstraintError(error)) throw error;
      return prisma.user.findUniqueOrThrow({
        where: { email: SYSTEM_USER_EMAIL },
      });
    }
  }
}
