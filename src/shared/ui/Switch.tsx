import type { ReactNode } from "react";
import { useT } from "../i18n/locale-context";

/**
 * Real on/off switch. The label is fixed (it never flips with the state): the state is exposed through
 * aria-checked and also shown as text, so it never relies on color alone.
 */
export function Switch({
  checked,
  onChange,
  label,
  help,
  icon,
  shortcut,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
  help?: string;
  icon?: ReactNode;
  /** Exposed as aria-keyshortcuts only; never rendered as a badge. */
  shortcut?: string;
}) {
  const t = useT();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-keyshortcuts={shortcut}
      onClick={onChange}
      className="fs-hover flex min-h-11 w-full items-center gap-3 rounded-lg px-3 py-1 text-left text-sm font-semibold"
    >
      {icon}
      <span className="grid min-w-0 flex-1">
        <span>{label}</span>
        {help && (
          <span className="text-xs font-normal text-[var(--color-muted)]">
            {help}
          </span>
        )}
      </span>
      <span className="text-xs font-medium text-[var(--color-muted)]">
        {t(checked ? "switch.on" : "switch.off")}
      </span>
      <span aria-hidden="true" className="fs-switch-track">
        <span className="fs-switch-thumb" />
      </span>
    </button>
  );
}
