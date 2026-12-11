import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useT } from "../i18n/locale-context";
import { Button } from "../ui/Button";
import { Copy, X } from "../ui/icons";

/** Trigger + native <dialog> (focus trap, Escape and focus return come from the browser). */
export function CopyDialogShell({
  actionLabel,
  title,
  initialOpen = false,
  children,
}: {
  actionLabel: string;
  title: string;
  /** Opens on mount (one-shot hand-off from another screen). */
  initialOpen?: boolean;
  children: (close: () => void) => ReactNode;
}) {
  const t = useT();
  const titleId = useId();
  const [open, setOpen] = useState(initialOpen);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) el.showModal();
    if (!open && el.open) el.close();
  }, [open]);
  return (
    <>
      <Button variant="secondary" onClick={() => setOpen(true)}>
        <Copy size={16} aria-hidden="true" />
        {actionLabel}
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby={titleId}
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === dialog.current && setOpen(false)}
        className="m-auto max-h-[92dvh] w-[min(100%-1rem,36rem)] overflow-auto rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg)] p-0 text-[var(--color-fg)] backdrop:bg-black/50"
      >
        {open && (
          <div className="grid gap-4 p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 id={titleId} className="m-0 text-lg font-semibold">
                {title}
              </h2>
              <Button
                variant="ghost"
                className="px-3"
                aria-label={t("copy.close")}
                onClick={() => setOpen(false)}
              >
                <X size={18} aria-hidden="true" />
              </Button>
            </div>
            {children(() => setOpen(false))}
          </div>
        )}
      </dialog>
    </>
  );
}
