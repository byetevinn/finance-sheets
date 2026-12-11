import { createContext, useContext, type ReactNode } from "react";
import type { Locale } from "../i18n/messages";
import type { Theme } from "../ui/HeaderControls";

/** The one live preference state (owned by the app layout), shared with Settings: no second copy. */
export interface PreferencesControls {
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
}

const Ctx = createContext<PreferencesControls | null>(null);

export function PreferencesProvider({
  value,
  children,
}: {
  value: PreferencesControls;
  children: ReactNode;
}) {
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/** Null outside the app layout: callers render nothing instead of inventing a state. */
export const usePreferencesControls = (): PreferencesControls | null =>
  useContext(Ctx);
