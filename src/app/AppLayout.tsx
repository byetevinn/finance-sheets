import { useCallback, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { SearchButton } from "../features/search/SearchButton";
import { SearchDialog } from "../features/search/SearchDialog";
import { clearPeopleReturn } from "../features/people/people-return";
import { clearEventsReturn } from "../features/events/events-return";
import { useHandoffGuard } from "./use-handoff-guard";
import { setSearchIntent } from "../features/search/search-intent";
import type { SearchEntry } from "../features/search/search-index";
import { useProjectedSnapshot } from "../shared/session/use-projected-snapshot";
import {
  usePersonalPrivacy,
  usePrivacy,
} from "../shared/privacy/privacy-context";
import { LocaleContext } from "../shared/i18n/locale-context";
import { PreferencesProvider } from "../shared/lib/preferences-context";
import { AppShell } from "../shared/ui/AppShell";
import { PwaStatus } from "./pwa/PwaStatus";
import { AppRoutes } from "./AppRoutes";
import { SECTION_PATHS, sectionFromPath } from "../shared/lib/sections";
import {
  useSession,
  useSessionController,
} from "../shared/session/session-context";
import { AccountMenu } from "../shared/session/AccountMenu";
import { SyncControl } from "../shared/session/SyncControl";
import { useGlobalShortcuts } from "../shared/shortcuts/use-global-shortcuts";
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
  useHandoffGuard();
  const values = usePrivacy();
  const personal = usePersonalPrivacy();
  // One dispatcher for every global shortcut of the registry; search only exists with data.
  useGlobalShortcuts({
    "search.open": canSearch ? openSearch : undefined,
    "privacy.values": values.toggle,
    "privacy.personal": personal.toggle,
  });
  const selectResult = (entry: SearchEntry) => {
    clearPeopleReturn();
    clearEventsReturn();
    setSearchIntent(entry.target);
    setSearchOpen(false);
    setNonce((n) => n + 1);
    navigate(SECTION_PATHS[entry.target.section]);
    requestAnimationFrame(() => document.getElementById("main")?.focus());
  };
  return (
    <LocaleContext.Provider value={locale}>
      <PreferencesProvider
        value={{
          theme,
          onThemeChange: setTheme,
          locale,
          onLocaleChange: setLocale,
        }}
      >
        <AppShell
          activeSection={sectionFromPath(pathname)}
          onNavigate={(section) => {
            // Explicit navigation drops the Back-button return point of the people hub.
            clearPeopleReturn();
            clearEventsReturn();
            navigate(SECTION_PATHS[section]);
          }}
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
              onOpenShortcuts={() =>
                navigate(SECTION_PATHS.shortcuts, { state: { from: pathname } })
              }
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
      </PreferencesProvider>
    </LocaleContext.Provider>
  );
}
