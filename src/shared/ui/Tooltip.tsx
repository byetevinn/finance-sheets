import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type FocusEvent,
  type ReactNode,
} from "react";
import { CircleHelp } from "./icons";
import { useFloating } from "./use-floating";

const BUBBLE =
  "z-30 w-max rounded-lg bg-[var(--color-fg)] px-3 py-2 text-xs font-medium text-[var(--color-bg)] shadow-[var(--shadow-pop)]";
const POPOVER =
  "z-30 w-72 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-3 py-2 text-sm text-[var(--color-fg)] shadow-[var(--shadow-pop)]";
const CLOSE_DELAY_MS = 120;

/**
 * Hover/keyboard-focus tooltip for icon actions (the action keeps its own accessible name; the
 * tooltip only repeats it). Not shown for touch: a tap performs the action and never opens it.
 * Hoverable (stays open over the bubble), dismissible with Escape, positioned inside the viewport.
 * Essential information must never live only here.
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
  const root = useRef<HTMLSpanElement>(null);
  const bubble = useRef<HTMLSpanElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const dismiss = useCallback(() => setOpen(false), []);
  const style = useFloating(open, root, bubble, 256, dismiss);
  useEffect(() => () => clearTimeout(timer.current), []);

  const show = () => {
    clearTimeout(timer.current);
    setOpen(true);
  };
  const hideSoon = () => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(false), CLOSE_DELAY_MS);
  };
  const onFocus = (e: FocusEvent<HTMLSpanElement>) => {
    const target = e.target as HTMLElement;
    if (target.matches(":focus-visible")) show();
  };
  return (
    <span
      ref={root}
      className="relative inline-flex"
      onPointerEnter={(e) => e.pointerType !== "touch" && show()}
      onPointerLeave={(e) => e.pointerType !== "touch" && hideSoon()}
      onFocus={onFocus}
      onBlur={() => setOpen(false)}
      onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
      aria-describedby={open ? id : undefined}
    >
      {children}
      {open && (
        <span
          role="tooltip"
          id={id}
          ref={bubble}
          className={BUBBLE}
          style={style}
        >
          {text}
        </span>
      )}
    </span>
  );
}

const OPEN_EVENT = "fs-help-open";

/**
 * Concept help (click/tap/Enter/Space). Closes on Escape (focus returns to the trigger), outside
 * pointer, focus leaving and scroll-independent repositioning; only one is open at a time.
 * The outside pointer is observed without preventing it, so it never hijacks the action beneath.
 * Never holds essential information.
 */
export function HelpPopover({ label, text }: { label: string; text: string }) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLSpanElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLSpanElement>(null);
  const dismiss = useCallback(() => setOpen(false), []);
  const style = useFloating(open, trigger, panel, 288, dismiss);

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
          e.stopPropagation();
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
        <span
          role="note"
          id={id}
          ref={panel}
          tabIndex={-1}
          className={`${POPOVER} outline-none`}
          style={style}
        >
          {text}
        </span>
      )}
    </span>
  );
}

/** Existing name kept for current call sites. */
export const HelpTip = HelpPopover;
