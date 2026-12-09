import { useEffect, useId, useRef, useState } from "react";
import { matches } from "../shortcuts/registry";
import { useT } from "../i18n/locale-context";
import type { Locale } from "../i18n/messages";
import { usePersonalPrivacy, usePrivacy } from "../privacy/privacy-context";
import { LocaleControl, ThemeControl, type Theme } from "../ui/HeaderControls";
import { PrivacyRows } from "../ui/PrivacyRows";
import { Tooltip } from "../ui/Tooltip";
import { EyeOff, Keyboard, Settings, UserRound } from "../ui/icons";
import { AccountActions } from "./AccountActions";
import { RememberedAccount } from "./RememberedAccount";
import { useSession } from "./session-context";

export interface AccountMenuProps {
  theme: Theme;
  onThemeChange: (theme: Theme) => void;
  locale: Locale;
  onLocaleChange: (locale: Locale) => void;
  settingsActive: boolean;
  onOpenSettings: () => void;
  onOpenShortcuts: () => void;
}

/**
 * Identity line. The full e-mail appears only for the live, VERIFIED identity (in memory) and only
 * while personal identification is visible; outside a session the remembered label stays masked.
 */
export function AccountIdentityLine() {
  const t = useT();
  const s = useSession();
  const personal = usePersonalPrivacy();
  if (s.identityEmail)
    return (
      <div className="grid gap-0.5 px-3" data-testid="verified-identity">
        <span className="text-xs text-[var(--color-muted)]">
          {t("account.verified")}
        </span>
        <span className="break-all text-sm font-semibold">
          {personal.hidden ? t("account.identityHidden") : s.identityEmail}
        </span>
      </div>
    );
  if (s.account) return <RememberedAccount className="px-3" />;
  return (
    <p className="m-0 px-3 text-sm text-[var(--color-muted)]">
      {s.mode === "demo" ? t("account.demo") : t("account.none")}
    </p>
  );
}

/** Header account menu, desktop and mobile: identity, privacy, appearance, settings and session actions. */
export function AccountMenu(p: AccountMenuProps) {
  const t = useT();
  const s = useSession();
  const values = usePrivacy();
  const personal = usePersonalPrivacy();
  const [open, setOpen] = useState(false);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.isComposing || e.keyCode === 229 || !matches("menu.close", e))
        return;
      setOpen(false);
      trigger.current?.focus();
    };
    const onPointer = (e: PointerEvent) =>
      !root.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open]);
  const hiding = values.hidden || personal.hidden;
  const label = hiding
    ? `${t("account.menu")}. ${t("account.privacyActive")}`
    : t("account.menu");
  const heading =
    "m-0 px-3 text-xs font-semibold uppercase tracking-wide text-[var(--color-muted)]";
  return (
    <div ref={root} className="relative">
      <Tooltip text={label}>
        <button
          ref={trigger}
          type="button"
          aria-label={label}
          aria-haspopup="true"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((v) => !v)}
          className="relative grid size-11 place-items-center rounded-full fs-solid"
        >
          <UserRound size={20} aria-hidden="true" />
          {hiding && (
            <span
              aria-hidden="true"
              className="absolute -right-0.5 -top-0.5 grid size-5 place-items-center rounded-full border-2 border-[var(--color-surface)] bg-[var(--color-fg)] text-[var(--color-surface)]"
            >
              <EyeOff size={10} />
            </span>
          )}
        </button>
      </Tooltip>
      {open && (
        <div
          id={id}
          role="group"
          aria-label={t("account.menu")}
          className="absolute right-0 top-full z-30 mt-2 grid max-h-[calc(100dvh-5rem)] w-80 max-w-[calc(100vw-1rem)] gap-3 overflow-y-auto rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-surface)] p-3 shadow-[var(--shadow-pop)]"
        >
          <AccountIdentityLine />
          <section aria-labelledby={`${id}-privacy`} className="grid gap-1">
            <h3 id={`${id}-privacy`} className={heading}>
              {t("account.privacy")}
            </h3>
            <PrivacyRows />
          </section>
          <section className="grid gap-2">
            <h3 className={heading}>{t("account.appearance")}</h3>
            <div className="px-3">
              <ThemeControl
                theme={p.theme}
                onThemeChange={p.onThemeChange}
                locale={p.locale}
              />
            </div>
            <h3 className={heading}>{t("account.language")}</h3>
            <div className="px-3">
              <LocaleControl
                locale={p.locale}
                onLocaleChange={p.onLocaleChange}
              />
            </div>
          </section>
          <section className="grid gap-1">
            <button
              type="button"
              aria-current={p.settingsActive ? "page" : undefined}
              onClick={() => {
                setOpen(false);
                p.onOpenSettings();
              }}
              className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-semibold ${p.settingsActive ? "fs-selected" : "fs-hover"}`}
            >
              <Settings size={20} aria-hidden="true" />
              {t("account.settings")}
            </button>
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                p.onOpenShortcuts();
              }}
              className="fs-hover flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-sm font-semibold"
            >
              <Keyboard size={20} aria-hidden="true" />
              {t("shortcuts.menu")}
            </button>
            {s.phase !== "idle" && (
              <AccountActions
                withIdentity={false}
                actions={["signOut"]}
                onDone={() => setOpen(false)}
              />
            )}
          </section>
        </div>
      )}
    </div>
  );
}
