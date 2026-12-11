import type { SnapshotView } from "../../../shared/lib/snapshot-view";
import type { DebtRow } from "../../receivables/lib/receivables-model";
import type { HistoryEvent } from "./history-types";

const blank = {
  scope: "obligation" as const,
  version: null,
  modality: null,
  status: null,
  installmentCount: null,
  recordKind: null,
};

/** Agreements and history records of one debt, placed only by their own effective date. */
export function debtEvents(r: DebtRow): HistoryEvent[] {
  const title = r.debt.description;
  return [
    ...r.agreements.map((a): HistoryEvent => ({
      ...blank,
      key: `a:${a.id}`,
      kind: "agreement",
      date: a.startDate,
      title,
      version: a.version,
      modality: a.modality,
      status: a.status,
      installmentCount: a.installmentCount,
    })),
    ...r.history.map((h): HistoryEvent => ({
      ...blank,
      key: `h:${h.id}`,
      kind: "record",
      date: h.effectiveDate,
      title,
      recordKind: h.kind,
    })),
  ];
}

/** Group-scoped agreements and records of the person's own groups (never summed into totals). */
export function groupEvents(s: SnapshotView, personId: string): HistoryEvent[] {
  const groups = new Map(
    s.debtGroups.filter((g) => g.personId === personId).map((g) => [g.id, g]),
  );
  const out: HistoryEvent[] = [];
  for (const a of s.agreements)
    if (a.scope === "Grupo" && a.obligationId && groups.has(a.obligationId))
      out.push({
        ...blank,
        key: `a:${a.id}`,
        kind: "agreement",
        date: a.startDate,
        title: groups.get(a.obligationId)?.name ?? null,
        scope: "group",
        version: a.version,
        modality: a.modality,
        status: a.status,
        installmentCount: a.installmentCount,
      });
  for (const h of s.history)
    if (h.groupId && groups.has(h.groupId))
      out.push({
        ...blank,
        key: `h:${h.id}`,
        kind: "record",
        date: h.effectiveDate,
        title: groups.get(h.groupId)?.name ?? null,
        scope: "group",
        recordKind: h.kind,
      });
  return out;
}
