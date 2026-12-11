import { moduleCoverage } from "../../../domain/availability";
import { useT } from "../../../shared/i18n/locale-context";
import type { SnapshotView } from "../../../shared/lib/snapshot-view";
import { CopyDialogShell } from "../../../shared/copy/CopyDialogShell";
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

/** Debt-summary action: the dialog shell around the shared copy body. */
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
  return (
    <CopyDialogShell actionLabel={t("copy.action")} title={t("copy.title")}>
      {(close) => (
        <CopyDialogBody
          snapshot={snapshot}
          personId={personId}
          today={today}
          stale={stale}
          onClose={close}
        />
      )}
    </CopyDialogShell>
  );
}
