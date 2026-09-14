import "server-only";

import { clerkClient } from "@clerk/nextjs/server";
import { LogLevel } from "@/generated/prisma/enums";
import prisma from "@/server/lib/prisma";
import type { UserRecord } from "@/server/types";
import { AdminUtils } from "@/server/utils/admin";
import { GeneralUtils } from "@/server/utils";

export class ClerkSyncError extends Error {
  constructor(
    public readonly status: number,
    message: string,
  ) {
    super(message);
    this.name = "ClerkSyncError";
  }
}

export type ClerkUserPayload = {
  clerkId: string;
  email: string;
  name: string;
};

const userInclude = { _count: { select: { bots: true } } } as const;

export class ClerkUsersService {
  private static requireEmail(email: string) {
    const normalized = email.trim().toLowerCase();
    if (!GeneralUtils.isEmail(normalized)) {
      throw new ClerkSyncError(422, "Clerk user has no usable email");
    }
    return normalized;
  }

  private static requireName(name: string, email: string) {
    const trimmed = name.trim();
    if (trimmed) return trimmed;
    const local = email.split("@")[0]?.trim();
    return local || "User";
  }

  private static async writeLog(message: string, userId: string) {
    await prisma.activityLog.create({
      data: {
        level: LogLevel.info,
        message,
        userId,
      },
    });
  }

  private static async findWithBots(id: string) {
    return prisma.user.findUniqueOrThrow({
      where: { id },
      include: userInclude,
    });
  }

  private static isMissingClerkUser(error: unknown) {
    if (!error || typeof error !== "object") return false;
    if ("status" in error && error.status === 404) return true;
    if (!("errors" in error) || !Array.isArray(error.errors)) return false;
    return error.errors.some(
      (item) =>
        item &&
        typeof item === "object" &&
        "code" in item &&
        item.code === "resource_not_found",
    );
  }

  private static async clerkUserExists(clerkId: string) {
    try {
      const client = await clerkClient();
      await client.users.getUser(clerkId);
      return true;
    } catch (error) {
      if (this.isMissingClerkUser(error)) return false;
      throw error;
    }
  }

  static async upsertClerkUser(input: ClerkUserPayload): Promise<UserRecord> {
    const clerkId = input.clerkId.trim();
    if (!clerkId) throw new ClerkSyncError(422, "Clerk user id is required");

    const email = this.requireEmail(input.email);
    const name = this.requireName(input.name, email);

    const byClerk = await prisma.user.findUnique({ where: { clerkId } });
    if (byClerk) {
      if (byClerk.email === email && byClerk.name === name) {
        return this.findWithBots(byClerk.id);
      }
      try {
        return await prisma.user.update({
          where: { id: byClerk.id },
          data: { email, name },
          include: userInclude,
        });
      } catch (error) {
        if (AdminUtils.isUniqueConstraintError(error)) {
          throw new ClerkSyncError(409, "Email already belongs to another user");
        }
        throw error;
      }
    }

    const byEmail = await prisma.user.findUnique({ where: { email } });
    if (byEmail) {
      const previousClerkId = byEmail.clerkId;
      const stale =
        previousClerkId != null &&
        previousClerkId !== clerkId &&
        !(await this.clerkUserExists(previousClerkId));
      if (previousClerkId && previousClerkId !== clerkId && !stale) {
        throw new ClerkSyncError(409, "Email already linked to a different Clerk user");
      }
      const linked = await prisma.user.update({
        where: { id: byEmail.id },
        data: {
          clerkId,
          name,
          ...(stale ? { disabled: false } : {}),
        },
        include: userInclude,
      });
      await this.writeLog(
        stale
          ? `User ${linked.name} relinked after the previous Clerk user was deleted`
          : `User ${linked.name} linked to Clerk`,
        linked.id,
      );
      return linked;
    }

    try {
      const created = await prisma.user.create({
        data: { clerkId, email, name },
        include: userInclude,
      });
      await this.writeLog(`User ${created.name} synced from Clerk`, created.id);
      return created;
    } catch (error) {
      if (!AdminUtils.isUniqueConstraintError(error)) throw error;
      const raced = await prisma.user.findUnique({ where: { clerkId } });
      if (raced) return this.findWithBots(raced.id);
      throw error;
    }
  }

  static async ensureLocalUser(clerkId: string): Promise<UserRecord> {
    const existing = await prisma.user.findUnique({
      where: { clerkId },
      include: userInclude,
    });
    if (existing) return existing;

    const client = await clerkClient();
    const clerkUser = await client.users.getUser(clerkId);
    const email =
      clerkUser.primaryEmailAddress?.emailAddress ??
      clerkUser.emailAddresses[0]?.emailAddress ??
      "";
    const name =
      [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ").trim() ||
      clerkUser.username ||
      "";

    return this.upsertClerkUser({ clerkId, email, name });
  }

  static async disableClerkUser(clerkId: string) {
    const id = clerkId.trim();
    if (!id) return null;

    const user = await prisma.user.findUnique({ where: { clerkId: id } });
    if (!user) return null;
    if (user.disabled) return user;

    const disabled = await prisma.user.update({
      where: { id: user.id },
      data: { disabled: true },
    });
    await this.writeLog(`User ${disabled.name} disabled (Clerk deleted)`, disabled.id);
    return disabled;
  }
}
