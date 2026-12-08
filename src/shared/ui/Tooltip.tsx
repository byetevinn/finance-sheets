import { useId, useState, type ReactNode } from "react";
import { CircleHelp } from "./icons";

/** Mobile: fixed between the screen margins at its natural vertical spot; from sm: centered under the trigger. */
const BUBBLE =
  "pointer-events-none fixed inset-x-4 z-30 mt-2 rounded-lg border border-[var(--color-border)] bg-[var(--color-fg)] px-3 py-2 text-xs font-medium text-[var(--color-bg)] shadow-lg sm:absolute sm:inset-x-auto sm:left-1/2 sm:top-full sm:w-max sm:max-w-64 sm:-translate-x-1/2";

/**
 * Hover/focus tooltip. It only repeats or complements visible text and the accessible name;
 * essential information must never live only here. Escape dismisses it.
 */
export function Tooltip({
  text,
  children,
}: {
  text: string;
  children: ReactNode;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <span
      className="relative inline-flex"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
      aria-describedby={open ? id : undefined}
    >
      {children}
      {open && (
        <span role="tooltip" id={id} className={BUBBLE}>
          {text}
        </span>
      )}
    </span>
  );
}

/** Touch-friendly help: a real button that toggles the explanation (tap, Enter/Space, Escape). */
export function HelpTip({ label, text }: { label: string; text: string }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <span
      className="relative inline-flex"
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((v) => !v)}
        className="grid size-8 place-items-center rounded-full text-[var(--color-muted)]"
      >
        <CircleHelp size={18} />
      </button>
      {open && (
        <span
          role="note"
          id={id}
          className={BUBBLE.replace("pointer-events-none ", "")}
        >
          {text}
        </span>
      )}
    </span>
  );
}
