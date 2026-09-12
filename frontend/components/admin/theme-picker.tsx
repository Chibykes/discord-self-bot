"use client";

import { Moon, Sun1 } from "iconsax-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";

export function ThemePicker() {
  const { resolvedTheme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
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
        <Sun1 size={16} variant="Linear" aria-hidden />
      ) : (
        <Moon size={16} variant="Linear" aria-hidden />
      )}
    </button>
  );
}
