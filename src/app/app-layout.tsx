import { useLocation, useNavigate } from "react-router-dom";
import { LocaleContext } from "../shared/i18n/locale-context";
import { AppShell } from "../shared/ui/AppShell";
import { AppRoutes } from "./routes";
import { SECTION_PATHS, sectionFromPath } from "./sections";
import { usePreferences } from "./use-preferences";

/** Shell + routes. Router-agnostic so tests can mount it in a MemoryRouter. */
export function AppLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { theme, setTheme, locale, setLocale } = usePreferences();
  return (
    <LocaleContext.Provider value={locale}>
      <AppShell
        activeSection={sectionFromPath(pathname)}
        onNavigate={(section) => navigate(SECTION_PATHS[section])}
        theme={theme}
        onThemeChange={setTheme}
        locale={locale}
        onLocaleChange={setLocale}
      >
        <AppRoutes />
      </AppShell>
    </LocaleContext.Provider>
  );
}
