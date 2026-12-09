import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { CircleHelp } from "./icons";

/** Mobile: fixed between the screen margins at its natural vertical spot; from sm: centered under the trigger. */
const BUBBLE =
  "pointer-events-none fixed inset-x-4 z-30 mt-2 rounded-lg bg-[var(--color-fg)] px-3 py-2 text-xs font-medium text-[var(--color-bg)] shadow-[var(--shadow-pop)] sm:absolute sm:inset-x-auto sm:left-1/2 sm:top-full sm:w-max sm:max-w-64 sm:-translate-x-1/2";
const POPOVER =
  "fixed inset-x-4 z-30 mt-2 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-fg)] shadow-[var(--shadow-pop)] sm:absolute sm:inset-x-auto sm:left-1/2 sm:top-full sm:w-72 sm:max-w-[min(18rem,calc(100vw-2rem))] sm:-translate-x-1/2";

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

const OPEN_EVENT = "fs-help-open";

/**
 * Concept help (click/tap/Enter/Space). Closes on Escape (focus returns to the trigger), outside
 * pointer and focus leaving; only one is open at a time. Never holds essential information.
 */
export function HelpPopover({ label, text }: { label: string; text: string }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLSpanElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onOther = (e: Event) =>
      (e as CustomEvent).detail !== id && setOpen(false);
    const onPointer = (e: PointerEvent) =>
      !root.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener(OPEN_EVENT, onOther);
    document.addEventListener("pointerdown", onPointer);
    return () => {
      document.removeEventListener(OPEN_EVENT, onOther);
      document.removeEventListener("pointerdown", onPointer);
    };
  }, [open, id]);

  const toggle = () => {
    if (!open)
      document.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: id }));
    setOpen((v) => !v);
  };
  return (
    <span
      ref={root}
      className="relative inline-flex"
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          setOpen(false);
          trigger.current?.focus();
        }
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={trigger}
        type="button"
        aria-label={label}
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={toggle}
        className="fs-hover grid size-11 place-items-center rounded-full text-[var(--color-muted)]"
      >
        <CircleHelp size={18} aria-hidden="true" />
      </button>
      {open && (
        <span role="note" id={id} className={POPOVER}>
          {text}
        </span>
      )}
    </span>
  );
}

/** Existing name kept for current call sites. */
export const HelpTip = HelpPopover;
