import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import { useT } from "../i18n/locale-context";
import { ChevronDown, X, type IconProps } from "../ui/icons";
import { useFloating } from "../ui/use-floating";
import { useMediaQuery } from "../ui/use-media-query";

/**
 * Button + on-demand panel. From 768px it is a popover anchored to the button (viewport-aware via
 * useFloating); below it is a bottom sheet with a backdrop. Both: Escape closes and restores focus to
 * the button, focus moves into the panel, outside pointer closes the popover, state lives in the parent
 * (nothing is lost when closing).
 */
export function PanelButton({
  label,
  icon: Icon,
  count = 0,
  children,
}: {
  label: string;
  icon: ComponentType<IconProps>;
  /** Active items inside the panel (shown next to the label). */
  count?: number;
  children: ReactNode;
}) {
  const t = useT();
  const id = useId();
  const wide = useMediaQuery("(min-width: 768px)");
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const close = useCallback((restore = true) => {
    setOpen(false);
    if (restore) trigger.current?.focus();
  }, []);
  const dismiss = useCallback(() => setOpen(false), []);
  const floating = useFloating(
    open && wide,
    trigger,
    panel,
    420,
    dismiss,
    "start",
  );

  useEffect(() => {
    if (open) panel.current?.focus({ preventScroll: true });
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    const pointer = (e: PointerEvent) => {
      const target = e.target as Node;
      // Select popups are portaled out of the panel: picking an option is not an outside click.
      if (
        target instanceof Element &&
        target.closest('[role="listbox"], [role="option"]')
      )
        return;
      if (
        wide &&
        !panel.current?.contains(target) &&
        !trigger.current?.contains(target)
      )
        close(false);
    };
    document.addEventListener("keydown", key);
    document.addEventListener("pointerdown", pointer);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", pointer);
    };
  }, [open, wide, close]);

  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => (open ? close(false) : setOpen(true))}
        className="fs-control inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-md)] border px-3 text-sm font-semibold"
      >
        <Icon size={16} aria-hidden="true" />
        {label}
        {count > 0 && (
          <span className="rounded-full bg-[var(--color-primary-soft)] px-2 text-xs text-[var(--color-primary)]">
            {count}
          </span>
        )}
        <ChevronDown
          size={16}
          aria-hidden="true"
          className={open ? "rotate-180" : ""}
        />
      </button>
      {open &&
        (wide ? (
          <div
            ref={panel}
            id={id}
            role="dialog"
            aria-label={label}
            tabIndex={-1}
            style={floating}
            className="fs-card z-40 grid w-[420px] gap-3 p-4 shadow-lg outline-none"
          >
            {children}
          </div>
        ) : (
          <div className="fixed inset-0 z-40">
            <button
              type="button"
              tabIndex={-1}
              aria-hidden="true"
              className="absolute inset-0 cursor-default bg-black/40"
              onClick={() => close()}
            />
            <div
              ref={panel}
              id={id}
              role="dialog"
              aria-modal="true"
              aria-label={label}
              tabIndex={-1}
              className="fs-card absolute inset-x-0 bottom-0 grid max-h-[85vh] gap-3 overflow-y-auto rounded-b-none p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] outline-none"
            >
              <div className="flex items-center justify-between gap-3">
                <h3 className="font-bold">{label}</h3>
                <button
                  type="button"
                  aria-label={t("list.closeDetails")}
                  onClick={() => close()}
                  className="fs-hover grid size-11 place-items-center rounded-lg"
                >
                  <X size={18} aria-hidden="true" />
                </button>
              </div>
              {children}
            </div>
          </div>
        ))}
    </>
  );
}
