import { useState } from "react";
import { moduleAvailable } from "../../../domain/availability";
import { useT } from "../../../shared/i18n/locale-context";
import type { SnapshotView } from "../../../shared/lib/snapshot-view";
import {
  usePersonalPrivacy,
  usePrivacy,
} from "../../../shared/privacy/privacy-context";
import { Choice } from "../../../shared/copy/CopyChoice";
import { CopyDialogShell } from "../../../shared/copy/CopyDialogShell";
import { BilateralPanel } from "./BilateralPanel";
import { HistoryPanel } from "./HistoryPanel";

type Kind = "bilateral" | "history";

export function PersonCopyBody({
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
  onClose: () => void;
}) {
  const t = useT();
  const [kind, setKind] = useState<Kind>("bilateral");
  // Hidden values or identification never feed a message: nothing is generated while hidden.
  const hidden = usePrivacy().hidden || usePersonalPrivacy().hidden;
  if (hidden)
    return (
      <p role="note" className="m-0 text-sm text-[var(--color-muted)]">
        {t("copy.blocked")}
      </p>
    );
  // A failed refresh keeps the previous snapshot in memory; it never feeds a billing message.
  if (stale)
    return (
      <p role="alert" className="m-0 text-sm text-[var(--color-warning)]">
        {t("copy.stale")}
      </p>
    );
  return (
    <div className="grid gap-4">
      <Choice<Kind>
        legend={t("pcopy.kind")}
        name="pcopy-kind"
        value={kind}
        onChange={setKind}
        options={[
          { id: "bilateral", label: t("pcopy.kind.bilateral") },
          { id: "history", label: t("pcopy.kind.history") },
        ]}
      />
      {kind === "bilateral" ? (
        <BilateralPanel
          snapshot={snapshot}
          personId={personId}
          today={today}
          onClose={onClose}
        />
      ) : (
        <HistoryPanel
          snapshot={snapshot}
          personId={personId}
          today={today}
          onClose={onClose}
        />
      )}
    </div>
  );
}

/**
 * Person-level copy entry (bilateral position #149 and history #129) reusing the shared copy
 * dialog, preview and explicit-copy flow. Hidden when the person module has no financial source.
 */
export function PersonCopyAction({
  snapshot,
  personId,
  today,
  stale,
  initialOpen = false,
}: {
  snapshot: SnapshotView;
  personId: string;
  today: string;
  stale: boolean;
  initialOpen?: boolean;
}) {
  const t = useT();
  if (
    !moduleAvailable(snapshot, "receivables") &&
    !moduleAvailable(snapshot, "payables")
  )
    return null;
  return (
    <CopyDialogShell
      initialOpen={initialOpen}
      actionLabel={t("pcopy.action")}
      title={t("pcopy.title")}
    >
      {(close) => (
        <PersonCopyBody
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
