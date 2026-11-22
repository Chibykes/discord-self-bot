"use client";

import type { ComponentType, ReactNode } from "react";
import { Notification, ProfileAdd } from "iconsax-react";
import { cn } from "cn";
import type { ActionKind, BotActionRef } from "@/services/actions/types";

type IconsaxIcon = ComponentType<{
  size?: string | number;
  color?: string;
  variant?: "Linear" | "Outline" | "Broken" | "Bold" | "Bulk" | "TwoTone";
  className?: string;
}>;

export type { BotActionRef };

export const ACTION_ICONS: Record<
  ActionKind,
  { label: string; Icon: IconsaxIcon }
> = {
  join_notification: {
    label: "Join Notification",
    Icon: Notification,
  },
  friend_welcome: {
    label: "Friend Welcome",
    Icon: ProfileAdd,
  },
};

export function actionMeta(kind: string) {
  if (kind in ACTION_ICONS) {
    return ACTION_ICONS[kind as ActionKind];
  }
  return null;
}

type BotActionIconsProps = {
  actions?: BotActionRef[] | null;
  size?: number;
  className?: string;
  empty?: ReactNode;
};

export function BotActionIcons({
  actions,
  size = 16,
  className,
  empty = <span className="text-muted-foreground">—</span>,
}: BotActionIconsProps) {
  const list = (actions ?? []).filter((action) => action.enabled);
  if (list.length === 0) return <>{empty}</>;

  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {list.map((action) => {
        const meta = actionMeta(action.kind);
        if (!meta) return null;
        const { Icon, label } = meta;
        return (
          <span
            key={action.kind}
            title={label}
            aria-label={label}
            className="inline-flex text-[var(--accent-brand)]"
          >
            <Icon size={size} color="currentColor" variant="Linear" />
          </span>
        );
      })}
    </div>
  );
}
