"use client";

import { RiMoonLine, RiSunLine } from "@remixicon/react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

export function ThemePicker() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setTimeout(() => {
      setMounted(true);
    }, 100);
  }, []);

  const dark = resolvedTheme !== "light";

  return (
    <button
      type="button"
      aria-label={dark ? "Switch to light theme" : "Switch to dark theme"}
      disabled={!mounted}
      onClick={() => setTheme(dark ? "light" : "dark")}
      className="flex h-8 w-8 items-center justify-center border border-border text-foreground transition-colors hover:border-[var(--accent-brand)]"
    >
      {mounted && !dark ? (
        <RiSunLine size={16} aria-hidden />
      ) : (
        <RiMoonLine size={16} aria-hidden />
      )}
    </button>
  );
}
