import { useEffect, useRef, useState } from "react";
import { moduleCoverage } from "../../../domain/availability";
import { useT } from "../../../shared/i18n/locale-context";
import type { SnapshotView } from "../../../shared/lib/snapshot-view";
import { Button } from "../../../shared/ui/Button";
import { Copy, X } from "../../../shared/ui/icons";
import { CopySummaryContent } from "./CopySummaryContent";

/** Local calendar date (not UTC), so the "current month" matches the user's day. */
export function localToday(now: Date = new Date()): string {
  const p = (n: number) => String(n).padStart(2, "0");
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** Stale data (failed refresh) never feeds a billing message. */
export function CopyDialogBody({
  snapshot,
  personId,
  today,
  stale,
  onClose,
}: {
  snapshot: SnapshotView;
  personId: string;
  today: string;
  stale: boolean;
  onClose?: () => void;
}) {
  const t = useT();
  // Cobertura parcial nunca alimenta uma cobrança: o resumo omitiria registros isolados.
  const incomplete = moduleCoverage(snapshot, "copy") !== "available";
  return stale || incomplete ? (
    <p role="alert" className="m-0 text-sm text-[var(--color-warning)]">
      {t(stale ? "copy.stale" : "cover.copyBlocked")}
    </p>
  ) : (
    <CopySummaryContent
      snapshot={snapshot}
      personId={personId}
      today={today}
      onClose={onClose}
    />
  );
}

/** Action + modal. Uses a native <dialog>: focus trap, Escape and focus return come from the browser. */
export function CopySummaryAction({
  snapshot,
  personId,
  today = localToday(),
  stale = false,
}: {
  snapshot: SnapshotView;
  personId: string;
  today?: string;
  stale?: boolean;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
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
        {t("copy.action")}
      </Button>
      <dialog
        ref={dialog}
        aria-labelledby="copy-title"
        onClose={() => setOpen(false)}
        onClick={(e) => e.target === dialog.current && setOpen(false)}
        className="m-auto max-h-[92dvh] w-[min(100%-1rem,36rem)] overflow-auto rounded-xl border border-[var(--color-border-subtle)] bg-[var(--color-bg)] p-0 text-[var(--color-fg)] backdrop:bg-black/50"
      >
        {open && (
          <div className="grid gap-4 p-4">
            <div className="flex items-center justify-between gap-2">
              <h2 id="copy-title" className="m-0 text-lg font-semibold">
                {t("copy.title")}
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
            <CopyDialogBody
              snapshot={snapshot}
              personId={personId}
              today={today}
              stale={stale}
              onClose={() => setOpen(false)}
            />
          </div>
        )}
      </dialog>
    </>
  );
}
