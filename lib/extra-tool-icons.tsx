"use client";

import type { ComponentType, ReactNode } from "react";
import { ProfileAdd } from "iconsax-react";
import { cn } from "cn";
import type {
  BotExtraToolRef,
  ExtraToolKind,
} from "@/services/extra-tools/types";

type IconsaxIcon = ComponentType<{
  size?: string | number;
  color?: string;
  variant?: "Linear" | "Outline" | "Broken" | "Bold" | "Bulk" | "TwoTone";
  className?: string;
}>;

export type { BotExtraToolRef };

export const EXTRA_TOOL_ICONS: Record<
  ExtraToolKind,
  { label: string; Icon: IconsaxIcon }
> = {
  friend_welcome: {
    label: "Friend Welcome",
    Icon: ProfileAdd,
  },
};

export function extraToolMeta(kind: string) {
  if (kind in EXTRA_TOOL_ICONS) {
    return EXTRA_TOOL_ICONS[kind as ExtraToolKind];
  }
  return null;
}

type BotExtraToolIconsProps = {
  tools?: BotExtraToolRef[] | null;
  size?: number;
  className?: string;
  empty?: ReactNode;
};

export function BotExtraToolIcons({
  tools,
  size = 16,
  className,
  empty = <span className="text-muted-foreground">—</span>,
}: BotExtraToolIconsProps) {
  const list = tools ?? [];
  if (list.length === 0) return <>{empty}</>;

  return (
    <div className={cn("flex flex-wrap items-center gap-1.5", className)}>
      {list.map((tool) => {
        const meta = extraToolMeta(tool.kind);
        if (!meta) return null;
        const { Icon, label } = meta;
        return (
          <span
            key={tool.kind}
            title={`${label}${tool.enabled ? "" : " (off)"}`}
            aria-label={`${label}${tool.enabled ? "" : " disabled"}`}
            className={cn(
              "inline-flex text-[var(--accent-brand)]",
              !tool.enabled && "opacity-40",
            )}
          >
            <Icon size={size} color="currentColor" variant="Linear" />
          </span>
        );
      })}
    </div>
  );
}
