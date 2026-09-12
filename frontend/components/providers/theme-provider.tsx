"use client";

import * as React from "react";
import { ThemeProvider as NextThemesProvider } from "next-themes";
import { ACCENT_STORAGE_KEY, ACCENTS, type Accent } from "@/lib/constants";

type ThemeProviderProps = React.ComponentProps<typeof NextThemesProvider> & {
  children: React.ReactNode;
};

function applyAccent(accent: Accent) {
  document.documentElement.setAttribute("data-accent", accent);
}

export function ThemeProvider({ children, ...props }: ThemeProviderProps) {
  React.useEffect(() => {
    const stored = window.localStorage.getItem(ACCENT_STORAGE_KEY);
    const accent = ACCENTS.includes(stored as Accent)
      ? (stored as Accent)
      : "slate";
    applyAccent(accent);
  }, []);

  return (
    <NextThemesProvider
      attribute="class"
      defaultTheme="dark"
      enableSystem
      disableTransitionOnChange
      {...props}
    >
      {children}
    </NextThemesProvider>
  );
}

export function setAccent(accent: Accent) {
  applyAccent(accent);
  window.localStorage.setItem(ACCENT_STORAGE_KEY, accent);
}

export function getAccent(): Accent {
  if (typeof window === "undefined") return "slate";
  const stored = window.localStorage.getItem(ACCENT_STORAGE_KEY);
  return ACCENTS.includes(stored as Accent) ? (stored as Accent) : "slate";
}
