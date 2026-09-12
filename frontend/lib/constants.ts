export const ACCENTS = ["slate", "ocean", "forest", "amber"] as const;
export type Accent = (typeof ACCENTS)[number];

export const ACCENT_STORAGE_KEY = "dsb-accent";
export const ADMIN_SESSION_COOKIE = "admin_session";
export const ADMIN_SESSION_TTL_SECONDS = 60 * 60 * 12; // 12h
