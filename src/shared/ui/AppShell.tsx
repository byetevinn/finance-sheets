import type { ReactNode } from "react";
import { HeaderControls, type Theme } from "./HeaderControls";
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
}

const NAV: {
  id: Section;
  key: MessageKey;
  Icon: ComponentType<IconProps>;
}[] = [
  { id: "dashboard", key: "nav.dashboard", Icon: Home },
  { id: "receivables", key: "nav.receivables", Icon: ArrowDownLeft },
  { id: "payables", key: "nav.payables", Icon: ArrowUpRight },
  { id: "events", key: "nav.events", Icon: Plane },
  { id: "settings", key: "nav.settings", Icon: Settings },
];

export function AppShell(p: AppShellProps) {
  const t = (k: MessageKey) => translate(p.locale, k);

  const navButton = (item: (typeof NAV)[number], layout: "side" | "bottom") => {
    const active = item.id === p.activeSection;
    const base = active
      ? "bg-[var(--color-primary)] text-[var(--color-on-primary)]"
      : "text-[var(--color-fg)]";
    const shape =
      layout === "side"
        ? "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-semibold"
        : "flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 text-[11px] font-semibold tracking-tight";
    return (
      <button
        key={item.id}
        type="button"
        aria-current={active ? "page" : undefined}
        onClick={() => p.onNavigate(item.id)}
        className={`${shape} ${base}`}
      >
        <item.Icon size={20} />
        {t(item.key)}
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
        className="hidden border-r border-[var(--color-border)] bg-[var(--color-surface)] p-4 md:block"
      >
        <p className="mb-6 text-lg font-bold">{t("appName")}</p>
        <div className="grid gap-1">{NAV.map((i) => navButton(i, "side"))}</div>
      </nav>

      <div className="flex min-w-0 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--color-border)] bg-[var(--color-bg)] px-4 py-3">
          <h1 className="whitespace-nowrap text-lg font-bold md:sr-only">
            {t("appName")}
          </h1>
          <div className="ml-auto flex items-center gap-2">
            <HeaderControls
              theme={p.theme}
              onThemeChange={p.onThemeChange}
              locale={p.locale}
              onLocaleChange={p.onLocaleChange}
            />
            <span
              role="img"
              aria-label={t("user.generic")}
              className="grid size-9 place-items-center rounded-full bg-[var(--color-primary)] text-[var(--color-on-primary)]"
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
          className="flex-1 p-4 pb-24 md:p-8 md:pb-8"
        >
          {p.children}
        </main>
      </div>

      <nav
        aria-label={t("nav.primary")}
        className="fixed inset-x-0 bottom-0 z-10 flex border-t border-[var(--color-border)] bg-[var(--color-surface)] md:hidden"
      >
        {NAV.map((i) => navButton(i, "bottom"))}
      </nav>
    </div>
  );
}
