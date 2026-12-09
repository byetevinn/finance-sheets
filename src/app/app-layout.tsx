import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { SearchButton } from "../features/search/SearchButton";
import { SearchDialog } from "../features/search/SearchDialog";
import { setSearchIntent } from "../features/search/search-intent";
import type { SearchEntry } from "../features/search/search-index";
import { useSearchShortcut } from "../features/search/use-search-shortcut";
import { useProjectedSnapshot } from "../shared/session/use-projected-snapshot";
import { LocaleContext } from "../shared/i18n/locale-context";
import { AppShell } from "../shared/ui/AppShell";
import { PwaStatus } from "./pwa/PwaStatus";
import { AppRoutes } from "./routes";
import { SECTION_PATHS, sectionFromPath } from "./sections";
import {
  useSession,
  useSessionController,
} from "../shared/session/session-context";
import { AccountMenu } from "../shared/session/AccountMenu";
import { SyncControl } from "../shared/session/SyncControl";
import { usePrivacyShortcuts } from "../shared/privacy/use-privacy-shortcuts";
import { usePreferences } from "./use-preferences";
import { useSessionLifecycle } from "./use-session-lifecycle";

/** Shell + routes. Router-agnostic so tests can mount it in a MemoryRouter. */
export function AppLayout() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const { theme, setTheme, locale, setLocale } = usePreferences();
  const controller = useSessionController();
  const session = useSession();
  useSessionLifecycle(controller);
  // Search reads only the privacy-projected in-memory snapshot of a ready session (fail closed).
  const snapshot = useProjectedSnapshot();
  const canSearch = session.phase === "ready" && snapshot !== null;
  const [searchOpen, setSearchOpen] = useState(false);
  // Selecting a result remounts the routes so the target page applies its one-shot intent.
  const [nonce, setNonce] = useState(0);
  useEffect(() => {
    if (!canSearch) setSearchOpen(false);
  }, [canSearch]);
  const openSearch = useCallback(() => setSearchOpen(true), []);
  useSearchShortcut(canSearch, openSearch);
  usePrivacyShortcuts();
  const selectResult = (entry: SearchEntry) => {
    setSearchIntent(entry.target);
    setSearchOpen(false);
    setNonce((n) => n + 1);
    navigate(SECTION_PATHS[entry.target.section]);
    requestAnimationFrame(() => document.getElementById("main")?.focus());
  };
  return (
    <LocaleContext.Provider value={locale}>
      <AppShell
        activeSection={sectionFromPath(pathname)}
        onNavigate={(section) => navigate(SECTION_PATHS[section])}
        theme={theme}
        onThemeChange={setTheme}
        locale={locale}
        onLocaleChange={setLocale}
        searchSlot={canSearch ? <SearchButton onClick={openSearch} /> : null}
        syncSlot={<SyncControl />}
        accountSlot={
          <AccountMenu
            theme={theme}
            onThemeChange={setTheme}
            locale={locale}
            onLocaleChange={setLocale}
            settingsActive={sectionFromPath(pathname) === "settings"}
            onOpenSettings={() => navigate(SECTION_PATHS.settings)}
          />
        }
      >
        <PwaStatus />
        <AppRoutes key={nonce} />
        {searchOpen && canSearch && snapshot && (
          <SearchDialog
            snapshot={snapshot}
            stale={session.syncStatus === "error"}
            onSelect={selectResult}
            onClose={() => setSearchOpen(false)}
          />
        )}
      </AppShell>
    </LocaleContext.Provider>
  );
}
