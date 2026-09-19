"use client";

import Link from "next/link";
import { More, Pause, Play, Slash, Stop, TickCircle } from "iconsax-react";
import type { BotStatusAction } from "@/services/admin/types";
import type { UserBotAction } from "@/services/me";

type ControlAction = BotStatusAction | UserBotAction;

const actions = {
  start: { label: "Start", icon: Play },
  pause: { label: "Pause", icon: Pause },
  stop: { label: "Stop", icon: Stop },
  disable: { label: "Disable", icon: Slash },
  enable: { label: "Enable", icon: TickCircle },
} as const;

export function statusActions(status: string): BotStatusAction[] {
  if (status === "running") return ["stop", "disable"];
  if (status === "disabled") return ["enable"];
  if (status === "expired") return ["disable"];
  return ["start", "disable"];
}

export function userStatusActions(status: string): UserBotAction[] {
  if (status === "disabled" || status === "expired") return [];
  if (status === "running") return ["stop"];
  return ["start"];
}

export function statusClass(status: string) {
  if (status === "running") return "text-[var(--success)]";
  if (status === "disabled") return "text-[#f87171]";
  if (status === "expired") return "text-[#fbbf24]";
  return "text-muted-foreground";
}

export function BotControls({
  id,
  status,
  pending,
  onAction,
  showManage = true,
  scope = "admin",
  manageHref,
}: {
  id: number;
  status: string;
  pending: boolean;
  onAction: (id: number, action: ControlAction) => void;
  showManage?: boolean;
  scope?: "admin" | "user";
  manageHref?: string;
}) {
  const visible = scope === "user" ? userStatusActions(status) : statusActions(status);
  return (
    <div className="flex items-center gap-1 lg:justify-end">
      {visible.map((action) => {
        const item = actions[action];
        const Icon = item.icon;
        return (
          <button
            key={action}
            type="button"
            aria-label={item.label}
            title={item.label}
            disabled={pending}
            onClick={() => onAction(id, action)}
            className={`inline-flex size-8 items-center justify-center disabled:opacity-30 ${
              action === "disable"
                ? "text-muted-foreground hover:text-[#f87171]"
                : "text-muted-foreground hover:text-[var(--accent-brand)]"
            }`}
          >
            <Icon size={16} color="currentColor" aria-hidden />
          </button>
        );
      })}
      {showManage ? (
        <Link
          href={manageHref ?? `/admin/bots/${id}`}
          aria-label={`Manage bot #${id}`}
          title="Manage"
          className="inline-flex size-8 items-center justify-center text-muted-foreground hover:text-[var(--accent-brand)]"
        >
          <More size={16} color="currentColor" aria-hidden />
        </Link>
      ) : null}
    </div>
  );
}
