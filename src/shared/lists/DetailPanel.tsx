import { useEffect, useRef, type ReactNode } from "react";
import { useT } from "../i18n/locale-context";
import { X } from "../ui/icons";
import { useMediaQuery } from "../ui/use-media-query";

/**
 * Detail of the selected row. From 1024px it is a side column (sticky aside); below it is a modal sheet
 * with Escape, focus on the close button and focus return to the row that opened it. Content is
 * rendered only while something is selected.
 */
export function DetailPanel({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const t = useT();
  const wide = useMediaQuery("(min-width: 1024px)");
  const close = useRef<HTMLButtonElement>(null);
  const opener = useRef<Element | null>(null);
  useEffect(() => {
    opener.current = document.activeElement;
    if (!wide) close.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("keydown", key);
      if (opener.current instanceof HTMLElement && opener.current.isConnected)
        opener.current.focus();
    };
    // Re-run only when the layout mode changes; onClose identity is irrelevant.
  }, [wide]);
  const header = (
    <div className="flex items-start justify-between gap-3">
      <h3 className="text-lg font-bold">{title}</h3>
      <button
        ref={close}
        type="button"
        aria-label={t("list.closeDetails")}
        onClick={onClose}
        className="fs-hover grid size-11 shrink-0 place-items-center rounded-lg"
      >
        <X size={18} aria-hidden="true" />
      </button>
    </div>
  );
  return wide ? (
    <aside
      aria-label={t("list.details")}
      className="fs-card sticky top-4 grid max-h-[calc(100vh-2rem)] gap-4 overflow-y-auto p-4"
    >
      {header}
      {children}
    </aside>
  ) : (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-40 grid grid-rows-[auto_1fr] gap-4 overflow-y-auto bg-[var(--color-bg)] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
    >
      {header}
      <div className="min-w-0">{children}</div>
    </div>
  );
}
