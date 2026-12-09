import { useEffect, useState, type ReactNode } from "react";
import {
  loadSidebar,
  savePreference,
  SIDEBAR_KEY,
  type SidebarMode,
} from "../lib/preferences";
import { watchSelection } from "./motion";
import { Tooltip } from "./Tooltip";
import { useMediaQuery } from "./use-media-query";
import type { Theme } from "./HeaderControls";
import { AppVersion } from "./AppVersion";
import {
  Home,
  Plane,
  CalendarDays,
  PanelLeftClose,
  PanelLeftOpen,
  ArrowDownLeft,
  ArrowUpRight,
  Users,
  type IconProps,
} from "./icons";
import type { ComponentType } from "react";
import { translate, type Locale, type MessageKey } from "../i18n/messages";

/** `settings` has no navigation item: it is reached from the account menu. */
export type Section =
  | "dashboard"
  | "receivables"
  | "payables"
  | "people"
  | "agenda"
  | "events"
  | "settings"
  | "shortcuts";
export type { Theme };

export interface AppShellProps {
  children: ReactNode;
  activeSection: Section;
  onNavigate: (section: Section) => void;
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
  /** Header slots owned by the session layer: search trigger (only with data), refresh, account menu. */
  searchSlot?: ReactNode;
  syncSlot?: ReactNode;
  accountSlot?: ReactNode;
}

const NAV: {
  id: Section;
  key: MessageKey;
  short?: MessageKey;
  Icon: ComponentType<IconProps>;
}[] = [
  { id: "dashboard", key: "nav.dashboard", Icon: Home },
  {
    id: "receivables",
    key: "nav.receivables",
    short: "nav.receivablesShort",
    Icon: ArrowDownLeft,
  },
  {
    id: "payables",
    key: "nav.payables",
    short: "nav.payablesShort",
    Icon: ArrowUpRight,
  },
  { id: "people", key: "nav.people", Icon: Users },
  { id: "agenda", key: "nav.agenda", Icon: CalendarDays },
  { id: "events", key: "nav.events", Icon: Plane },
];

const GRID: Record<SidebarMode, string> = {
  auto: "md:grid-cols-[72px_1fr] lg:grid-cols-[240px_1fr]",
  collapsed: "md:grid-cols-[72px_1fr]",
  expanded: "md:grid-cols-[240px_1fr]",
};
/** Label visibility in the side menu; collapsed shows an icon rail with the label for screen readers. */
const LABEL: Record<SidebarMode, string> = {
  auto: "md:sr-only lg:not-sr-only",
  collapsed: "md:sr-only",
  expanded: "",
};

function browserStorage() {
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function AppShell(p: AppShellProps) {
  const t = (k: MessageKey) => translate(p.locale, k);
  const [sidebar, setSidebar] = useState<SidebarMode>(() =>
    loadSidebar(browserStorage()),
  );
  const wide = useMediaQuery("(min-width: 1024px)");
  useEffect(() => watchSelection(), []);
  // Visual state, not the stored preference: `auto` is an icon rail on tablets and full from 1024px.
  const expanded = sidebar === "expanded" || (sidebar === "auto" && wide);
  const toggleSidebar = () => {
    const next: SidebarMode = expanded ? "collapsed" : "expanded";
    setSidebar(next);
    savePreference(browserStorage(), SIDEBAR_KEY, next);
  };

  const navButton = (item: (typeof NAV)[number], layout: "side" | "bottom") => {
    const active = item.id === p.activeSection;
    const focus = "focus-visible:outline-offset-[-3px]";
    const base = active ? "fs-selected" : "fs-hover text-[var(--color-fg)]";
    const shape =
      layout === "side"
        ? `flex min-h-11 w-full items-center gap-3 rounded-[var(--radius-md)] px-3 text-sm font-semibold ${sidebar === "expanded" ? "" : sidebar === "collapsed" ? "md:justify-center md:px-0" : "md:justify-center md:px-0 lg:justify-start lg:px-3"}`
        : "flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 text-[11px] font-semibold tracking-tight";
    const button = (
      <button
        key={item.id}
        type="button"
        aria-current={active ? "page" : undefined}
        onClick={() => p.onNavigate(item.id)}
        className={`${shape} ${base} ${focus}`}
      >
        <item.Icon size={20} aria-hidden="true" />
        <span
          className={`min-w-0 truncate ${layout === "side" ? LABEL[sidebar] : ""}`}
        >
          {t(layout === "bottom" && item.short ? item.short : item.key)}
        </span>
      </button>
    );
    return layout === "side" && !expanded ? (
      <Tooltip key={item.id} text={t(item.key)}>
        {button}
      </Tooltip>
    ) : (
      button
    );
  };

  return (
    <div
      className={`min-h-screen bg-[var(--color-bg)] text-[var(--color-fg)] md:grid ${GRID[sidebar]}`}
    >
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-[var(--color-primary)] focus:p-3 focus:text-[var(--color-on-primary)]"
      >
        {t("nav.skip")}
      </a>

      <nav
        aria-label={t("nav.primary")}
        className="hidden border-r border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-4 md:sticky md:top-0 md:flex md:h-screen md:flex-col"
      >
        <div className="mb-6 flex items-center justify-between gap-2">
          <p className={`m-0 truncate text-lg font-bold ${LABEL[sidebar]}`}>
            {t("appName")}
          </p>
          <Tooltip text={t(expanded ? "nav.collapse" : "nav.expand")}>
            <button
              type="button"
              aria-label={t(expanded ? "nav.collapse" : "nav.expand")}
              aria-expanded={expanded}
              onClick={toggleSidebar}
              className="fs-hover grid size-11 shrink-0 place-items-center rounded-lg"
            >
              {expanded ? (
                <PanelLeftClose size={20} aria-hidden="true" />
              ) : (
                <PanelLeftOpen size={20} aria-hidden="true" />
              )}
            </button>
          </Tooltip>
        </div>
        <div className="grid gap-1">{NAV.map((i) => navButton(i, "side"))}</div>
        <div className="mt-auto">
          <AppVersion className={`px-3 pt-4 ${LABEL[sidebar]}`} />
        </div>
      </nav>

      <div className="flex min-w-0 flex-col">
        <header className="flex min-w-0 items-center gap-2 border-b border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-4 py-3">
          <h1 className="min-w-0 shrink truncate whitespace-nowrap text-lg font-bold md:sr-only">
            {t("appName")}
          </h1>
          <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-2">
            {p.searchSlot && (
              <div className="@container min-w-11 w-full max-w-[440px] flex-[0_1_400px] [&>span]:w-full md:max-w-[280px] lg:max-w-[440px]">
                {p.searchSlot}
              </div>
            )}
            {p.syncSlot}
            {p.accountSlot}
          </div>
        </header>

        <main
          id="main"
          tabIndex={-1}
          className="min-w-0 flex-1 p-4 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:p-8 md:pb-8"
        >
          {p.children}
        </main>
      </div>

      <nav
        aria-label={t("nav.primary")}
        className="fixed inset-x-0 bottom-0 z-10 flex border-t border-[var(--color-border-subtle)] bg-[var(--color-surface)] pb-[env(safe-area-inset-bottom)] md:hidden"
      >
        {NAV.map((i) => navButton(i, "bottom"))}
      </nav>
    </div>
  );
}
