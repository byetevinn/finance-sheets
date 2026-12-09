import type { Locale } from "../i18n/messages";
import type { Theme } from "../ui/AppShell";

/** Only non-sensitive UI preferences are persisted. Never tokens or financial data. */
export const THEME_KEY = "fs.theme";
export const LOCALE_KEY = "fs.locale";
export const SIDEBAR_KEY = "fs.sidebar";

/** Sidebar width preference (UI only). `auto`: icon rail on tablets, full menu from 1024px. */
export type SidebarMode = "auto" | "collapsed" | "expanded";

export function loadSidebar(storage: PrefStorage | null): SidebarMode {
  const value = safeGet(storage, SIDEBAR_KEY);
  return value === "collapsed" || value === "expanded" ? value : "auto";
}

export interface PrefStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
}

export function loadTheme(storage: PrefStorage | null): Theme {
  const value = safeGet(storage, THEME_KEY);
  return value === "light" || value === "dark" || value === "system"
    ? value
    : "system";
}

export function loadLocale(storage: PrefStorage | null): Locale {
  const value = safeGet(storage, LOCALE_KEY);
  return value === "en" || value === "pt-BR" ? value : "pt-BR";
}

export function savePreference(
  storage: PrefStorage | null,
  key: typeof THEME_KEY | typeof LOCALE_KEY | typeof SIDEBAR_KEY,
  value: string,
): void {
  try {
    storage?.setItem(key, value);
  } catch {
    /* storage blocked: preference lives in memory only */
  }
}

export function isDark(theme: Theme, systemPrefersDark: boolean): boolean {
  return theme === "dark" || (theme === "system" && systemPrefersDark);
}

function safeGet(storage: PrefStorage | null, key: string): string | null {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}
