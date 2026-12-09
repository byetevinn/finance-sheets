import type { ReactNode } from "react";
import { HeaderControls, PrivacyControls, type Theme } from "./HeaderControls";
import { AppVersion } from "./AppVersion";
import { MoreMenu } from "./MoreMenu";
import {
  Home,
  Plane,
  Settings,
  ArrowDownLeft,
  ArrowUpRight,
  type IconProps,
} from "./icons";
import type { ComponentType } from "react";
import { translate, type Locale, type MessageKey } from "../i18n/messages";

export type Section =
  "dashboard" | "receivables" | "payables" | "events" | "settings";
export type { Theme };

export interface AppShellProps {
  children: ReactNode;
  activeSection: Section;
  onNavigate: (section: Section) => void;
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
  /** Present only while a session can be ended. */
  onSignOut?: () => void;
  /** Header slots owned by the session layer (refresh action, desktop account menu, mobile "More" content). */
  syncSlot?: ReactNode;
  accountSlot?: ReactNode;
  moreSlot?: ReactNode;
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
  { id: "events", key: "nav.events", Icon: Plane },
  { id: "settings", key: "nav.settings", Icon: Settings },
];

export function AppShell(p: AppShellProps) {
  const t = (k: MessageKey) => translate(p.locale, k);

  const navButton = (item: (typeof NAV)[number], layout: "side" | "bottom") => {
    const active = item.id === p.activeSection;
    const focus = "focus-visible:outline-offset-[-3px]";
    const base = active ? "fs-selected" : "fs-hover text-[var(--color-fg)]";
    const shape =
      layout === "side"
        ? "flex min-h-11 w-full items-center gap-3 rounded-[var(--radius-md)] px-3 text-sm font-semibold"
        : "flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 text-[11px] font-semibold tracking-tight";
    return (
      <button
        key={item.id}
        type="button"
        aria-current={active ? "page" : undefined}
        onClick={() => p.onNavigate(item.id)}
        className={`${shape} ${base} ${focus}`}
      >
        <item.Icon size={20} aria-hidden="true" />
        <span className="min-w-0 truncate">
          {t(layout === "bottom" && item.short ? item.short : item.key)}
        </span>
      </button>
    );
  };

  return (
    <div className="min-h-screen bg-[var(--color-bg)] text-[var(--color-fg)] md:grid md:grid-cols-[240px_1fr]">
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
        <p className="mb-6 text-lg font-bold">{t("appName")}</p>
        <div className="grid gap-1">{NAV.map((i) => navButton(i, "side"))}</div>
        <AppVersion className="mt-auto px-3 pt-4" />
      </nav>

      <div className="flex min-w-0 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-4 py-3">
          <h1 className="whitespace-nowrap text-lg font-bold md:sr-only">
            {t("appName")}
          </h1>
          <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
            <div className="hidden flex-wrap items-center justify-end gap-2 md:flex">
              <HeaderControls
                theme={p.theme}
                onThemeChange={p.onThemeChange}
                locale={p.locale}
                onLocaleChange={p.onLocaleChange}
              />
            </div>
            <div className="flex items-center gap-2 md:hidden">
              <PrivacyControls locale={p.locale} />
            </div>
            {p.syncSlot}
            {p.accountSlot && (
              <div className="hidden md:block">{p.accountSlot}</div>
            )}
            <span
              role="img"
              aria-label={t("user.generic")}
              className={`grid size-9 place-items-center rounded-full bg-[var(--color-primary)] text-[var(--color-on-primary)] ${p.accountSlot ? "md:hidden" : ""}`}
            >
              <svg
                viewBox="0 0 24 24"
                width="20"
                height="20"
                fill="currentColor"
                aria-hidden="true"
              >
                <circle cx="12" cy="8" r="4" />
                <path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7z" />
              </svg>
            </span>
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
        {NAV.filter((i) => i.id !== "settings").map((i) =>
          navButton(i, "bottom"),
        )}
        <MoreMenu
          theme={p.theme}
          onThemeChange={p.onThemeChange}
          locale={p.locale}
          onLocaleChange={p.onLocaleChange}
          settingsActive={p.activeSection === "settings"}
          onOpenSettings={() => p.onNavigate("settings")}
          onSignOut={p.onSignOut}
          extra={p.moreSlot}
        />
      </nav>
    </div>
  );
}
