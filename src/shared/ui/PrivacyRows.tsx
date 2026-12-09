import { useT } from "../i18n/locale-context";
import { usePersonalPrivacy, usePrivacy } from "../privacy/privacy-context";
import { PRIVACY_SHORTCUTS } from "../privacy/use-privacy-shortcuts";
import { Eye, EyeOff, UserRound, UserRoundX } from "./icons";

/** Two independent switches, each with its documented shortcut. State is text + aria-checked, not color alone. */
export function PrivacyRows() {
  const t = useT();
  const values = usePrivacy();
  const personal = usePersonalPrivacy();
  const rows = [
    {
      flag: values,
      label: t(values.hidden ? "privacy.show" : "privacy.hide"),
      state: t(values.hidden ? "privacy.stateHidden" : "privacy.stateVisible"),
      Icon: values.hidden ? EyeOff : Eye,
      keys: PRIVACY_SHORTCUTS.values,
    },
    {
      flag: personal,
      label: t(personal.hidden ? "personal.show" : "personal.hide"),
      state: t(
        personal.hidden ? "personal.stateHidden" : "personal.stateVisible",
      ),
      Icon: personal.hidden ? UserRoundX : UserRound,
      keys: PRIVACY_SHORTCUTS.personal,
    },
  ];
  return (
    <div role="group" aria-label={t("account.privacy")} className="grid gap-1">
      {rows.map(({ flag, label, state, Icon, keys }) => (
        <button
          key={keys}
          type="button"
          role="switch"
          aria-checked={flag.hidden}
          aria-keyshortcuts={keys.replaceAll("+", "+")}
          onClick={flag.toggle}
          className={`flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left text-sm font-semibold ${flag.hidden ? "fs-selected" : "fs-hover"}`}
        >
          <Icon size={18} aria-hidden="true" />
          <span className="grid min-w-0 flex-1">
            <span>{label}</span>
            <span className="text-xs font-normal text-[var(--color-muted)]">
              {state}
            </span>
          </span>
          <kbd className="rounded border border-[var(--color-border-subtle)] px-1.5 py-0.5 text-[11px] font-medium text-[var(--color-muted)]">
            {keys}
          </kbd>
        </button>
      ))}
    </div>
  );
}
