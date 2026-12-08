import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { translate, type Locale } from "../i18n/messages";
import {
  LocaleControl,
  ThemeControl,
  type HeaderControlsProps,
} from "./HeaderControls";
import { AppVersion } from "./AppVersion";
import { Ellipsis, LogOut, Settings } from "./icons";

export interface MoreMenuProps extends HeaderControlsProps {
  settingsActive: boolean;
  onOpenSettings: () => void;
  /** Present only while there is a session to end. */
  onSignOut?: () => void;
  /** Session content (refresh status, account actions); replaces the plain sign-out row. */
  extra?: ReactNode;
  locale: Locale;
}

const ROW =
  "flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-semibold";

/** Mobile "More": settings, theme, language and sign out. Privacy stays in the header. */
export function MoreMenu(p: MoreMenuProps) {
  const t = (k: Parameters<typeof translate>[1]) => translate(p.locale, k);
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (restoreFocus: boolean) => {
      setOpen(false);
      if (restoreFocus) trigger.current?.focus();
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close(true);
    const onPointer = (e: PointerEvent) =>
      !root.current?.contains(e.target as Node) && close(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);

  return (
    <div ref={root} className="relative flex min-w-0 flex-1">
      <button
        ref={trigger}
        type="button"
        aria-expanded={open}
        aria-controls={id}
        aria-current={p.settingsActive ? "page" : undefined}
        onClick={() => setOpen((v) => !v)}
        className={`flex min-h-14 min-w-0 flex-1 flex-col items-center justify-center gap-0.5 px-0.5 text-[11px] font-semibold tracking-tight ${p.settingsActive || open ? "bg-[var(--color-primary)] text-[var(--color-on-primary)]" : "text-[var(--color-fg)]"}`}
      >
        <Ellipsis size={20} />
        {t("nav.more")}
      </button>
      {open && (
        <div
          id={id}
          role="group"
          aria-label={t("nav.moreTitle")}
          className="fixed inset-x-2 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-20 grid max-h-[70vh] gap-3 overflow-y-auto rounded-xl border border-[var(--color-border)] bg-[var(--color-surface)] p-3 shadow-lg"
        >
          <button
            type="button"
            className={ROW}
            onClick={() => {
              setOpen(false);
              p.onOpenSettings();
            }}
          >
            <Settings size={20} />
            {t("nav.settings")}
          </button>
          <div className="flex flex-wrap gap-2">
            <ThemeControl
              theme={p.theme}
              onThemeChange={p.onThemeChange}
              locale={p.locale}
            />
            <LocaleControl
              locale={p.locale}
              onLocaleChange={p.onLocaleChange}
            />
          </div>
          {p.extra}
          {!p.extra && p.onSignOut && (
            <button
              type="button"
              className={ROW}
              onClick={() => {
                setOpen(false);
                p.onSignOut?.();
              }}
            >
              <LogOut size={20} />
              {t("session.signOut")}
            </button>
          )}
          <AppVersion className="px-3" />
        </div>
      )}
    </div>
  );
}
