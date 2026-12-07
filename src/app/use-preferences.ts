import { useCallback, useEffect, useState } from "react";
import type { Locale } from "../shared/i18n/messages";
import {
  LOCALE_KEY,
  THEME_KEY,
  isDark,
  loadLocale,
  loadTheme,
  savePreference,
  type PrefStorage,
} from "../shared/lib/preferences";
import type { Theme } from "../shared/ui/AppShell";

function browserStorage(): PrefStorage | null {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function usePreferences() {
  const [theme, setThemeState] = useState<Theme>(() =>
    loadTheme(browserStorage()),
  );
  const [locale, setLocaleState] = useState<Locale>(() =>
    loadLocale(browserStorage()),
  );

  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () =>
      document.documentElement.classList.toggle(
        "dark",
        isDark(theme, media.matches),
      );
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  const setTheme = useCallback((value: Theme) => {
    setThemeState(value);
    savePreference(browserStorage(), THEME_KEY, value);
  }, []);
  const setLocale = useCallback((value: Locale) => {
    setLocaleState(value);
    savePreference(browserStorage(), LOCALE_KEY, value);
  }, []);

  return { theme, setTheme, locale, setLocale };
}
