import { moduleAvailable } from "../../../domain/availability";
import type { Iso, SnapshotView } from "../../../shared/lib/snapshot-view";
import type { PersonRow } from "./people-model";

export type HistoryEntryKind = "receipt" | "payment" | "agreement" | "record";

export interface HistoryEntry {
  key: string;
  kind: HistoryEntryKind;
  /** Real date of the movement/effect. Null never becomes a date. */
  date: Iso;
  /** Competence month (yyyy-mm) as informed by the sheet; distinct from the real date. */
  referenceMonth: string | null;
  amountCents: number | null;
  title: string | null;
  /** Agreement version, when informed. */
  version: number | null;
  /** Free label already projected by privacy (modality, kind), or null. */
  label: string | null;
  /** Audit timestamp of a record (when it was written), shown apart from effective dates. */
  recordedAt: string | null;
}

export interface PersonHistory {
  /** Entries with a real date, newest first. */
  dated: HistoryEntry[];
  /** No real date but a competence month: listed by competence, never as a dated event. */
  competenceOnly: HistoryEntry[];
  /** Neither: no chronology is invented. */
  undated: HistoryEntry[];
}

const base = {
  referenceMonth: null,
  amountCents: null,
  title: null,
  version: null,
  label: null,
  recordedAt: null,
} as const;

/**
 * Consultation history of one person from rows the Receivables/Payables models already built
 * (movements, agreements, history records). Entries come only from the person's own obligations by
 * canonical ID and are deduplicated by record ID.
 */
export function buildPersonHistory(
  s: SnapshotView,
  row: PersonRow,
): PersonHistory {
  const entries = new Map<string, HistoryEntry>();
  const put = (e: HistoryEntry) => entries.set(e.key, e);
  const groups = new Set(
    s.debtGroups.filter((g) => g.personId === row.person.id).map((g) => g.id),
  );
  for (const d of row.debts) {
    for (const r of d.receipts)
      put({
        ...base,
        key: `r:${r.id}`,
        kind: "receipt",
        date: r.date,
        referenceMonth: r.referenceMonth,
        amountCents: r.amountCents,
        title: d.debt.description,
      });
    for (const a of d.agreements)
      put({
        ...base,
        key: `a:${a.id}`,
        kind: "agreement",
        date: a.startDate,
        title: d.debt.description,
        version: a.version,
        label: a.modality,
      });
    for (const h of d.history)
      put({
        ...base,
        key: `h:${h.id}`,
        kind: "record",
        date: h.effectiveDate,
        title: d.debt.description,
        label: h.kind,
        recordedAt: h.recordedAt,
      });
  }
  if (moduleAvailable(s, "receivables")) {
    for (const a of s.agreements)
      if (a.scope === "Grupo" && a.obligationId && groups.has(a.obligationId))
        put({
          ...base,
          key: `a:${a.id}`,
          kind: "agreement",
          date: a.startDate,
          version: a.version,
          label: a.modality,
        });
    for (const h of s.history)
      if (h.groupId && groups.has(h.groupId))
        put({
          ...base,
          key: `h:${h.id}`,
          kind: "record",
          date: h.effectiveDate,
          label: h.kind,
          recordedAt: h.recordedAt,
        });
  }
  for (const p of row.payables)
    for (const x of p.payments)
      put({
        ...base,
        key: `p:${x.id}`,
        kind: "payment",
        date: x.date,
        referenceMonth: x.referenceMonth,
        amountCents: x.amountCents,
        title: p.payable.description,
      });

  const all = [...entries.values()];
  const byKey = (a: HistoryEntry, b: HistoryEntry) =>
    a.key.localeCompare(b.key);
  return {
    dated: all
      .filter((e) => e.date)
      .sort(
        (a, b) => (b.date ?? "").localeCompare(a.date ?? "") || byKey(a, b),
      ),
    competenceOnly: all
      .filter((e) => !e.date && e.referenceMonth)
      .sort(
        (a, b) =>
          (b.referenceMonth ?? "").localeCompare(a.referenceMonth ?? "") ||
          byKey(a, b),
      ),
    undated: all.filter((e) => !e.date && !e.referenceMonth).sort(byKey),
  };
}
