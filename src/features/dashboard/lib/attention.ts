import { sumKnown, type SnapshotView } from "../../../shared/lib/snapshot-view";
import {
  indicatorsKnown,
  moduleAvailable,
  moduleCoverage,
  type SheetKey,
} from "../../../domain/availability";
import { addDays } from "../../agenda/lib/agenda-dates";
import { cutItems } from "../../agenda/lib/agenda-cut";
import type { AgendaItem } from "../../agenda/lib/agenda-model";
import { settlementEvents } from "../../events/lib/event-model";
import { buildPayables } from "../../payables/lib/payables-model";
import { debtBuckets } from "../../receivables/lib/receivables-model";
import type { SearchTarget } from "../../search/search-index";

export type AttentionKind =
  | "overdueReceivables"
  | "overduePayables"
  | "upcoming"
  | "undatedReceivables"
  | "undatedPayables"
  | "pendingSettlements";

/** What one count counts. Counts of different units are never added together. */
export type AttentionUnit = "debts" | "payables" | "entries" | "events";

export interface AttentionItem {
  kind: AttentionKind;
  count: number;
  unit: AttentionUnit;
  /** Informative amount of the same population (null = unknown; never shown as zero). */
  cents?: number | null;
  /** Entries in the same cut whose plan cannot be proven: listed and flagged, not in `count`. */
  uncertainCount?: number;
  /** Cobertura incompleta: a contagem é um mínimo (só registros validados) e o valor é desconhecido. */
  partial?: boolean;
  /** Where the drill-down lands, with the filter that reproduces exactly this population. */
  target: SearchTarget;
}

export const UPCOMING_DAYS = 7;

export { addDays };

/** Interval of the "upcoming" attention entry: today through `days` ahead (local date, inclusive). */
export const upcomingWindow = (today: string, days = UPCOMING_DAYS) => ({
  from: today,
  to: addDays(today, days),
});

/** Unsettled receivable/payable entries dated from today up to `days` ahead (never overdue ones). */
export function upcomingItems(
  s: SnapshotView,
  today: string,
  days = UPCOMING_DAYS,
  personId = "",
): AgendaItem[] {
  return cutItems(s, today, { ...upcomingWindow(today, days), personId });
}

/**
 * Attention center. Each entry is a disjoint population (overdue = confirmed past date, upcoming = from
 * today on, undated = no date at all; approximate dates are never classified as overdue), counted once.
 * Zero-count entries are omitted. `personId` narrows every list like the rest of the dashboard.
 */
export function buildAttention(
  s: SnapshotView,
  today: string,
  personId: string | null = null,
): AttentionItem[] {
  const out: AttentionItem[] = [];
  const pick = <T>(
    xs: T[],
    cents: (x: T) => number | null,
    module: Parameters<typeof moduleCoverage>[1],
    source: SheetKey,
  ) => ({
    count: xs.length,
    cents: indicatorsKnown(s, source) ? sumKnown(xs.map(cents)) : null,
    ...(moduleCoverage(s, module) === "partial" ? { partial: true } : {}),
  });
  const who = personId ?? undefined;
  // A module whose source tables are unavailable contributes nothing: no misleading zero or link.
  if (moduleAvailable(s, "receivables")) {
    const debts = s.debts.filter((d) => !personId || d.personId === personId);
    const overdue = debts.filter((d) => debtBuckets(d).includes("overdue"));
    const undated = debts.filter((d) => debtBuckets(d).includes("undated"));
    out.push(
      {
        kind: "overdueReceivables",
        unit: "debts",
        ...pick(overdue, (d) => d.overdueCents, "receivables", "debts"),
        target: { section: "receivables", bucket: "overdue", personId: who },
      },
      {
        kind: "undatedReceivables",
        unit: "debts",
        ...pick(undated, (d) => d.undatedCents, "receivables", "debts"),
        target: { section: "receivables", bucket: "undated", personId: who },
      },
    );
  }
  if (moduleAvailable(s, "payables")) {
    const rows = buildPayables(s, today).rows.filter(
      (r) => !personId || r.payable.creditorId === personId,
    );
    const late = rows.filter((r) => r.bucket === "late");
    const undated = rows.filter((r) => r.bucket === "undated");
    out.push(
      {
        kind: "overduePayables",
        unit: "payables",
        ...pick(late, (r) => r.payable.balanceCents, "payables", "payables"),
        target: { section: "payables", bucket: "late", creditorId: who },
      },
      {
        kind: "undatedPayables",
        unit: "payables",
        ...pick(undated, (r) => r.payable.balanceCents, "payables", "payables"),
        target: { section: "payables", bucket: "undated", creditorId: who },
      },
    );
  }
  if (moduleAvailable(s, "agenda")) {
    const window = upcomingWindow(today);
    const all = upcomingItems(s, today, UPCOMING_DAYS, personId ?? "");
    out.push({
      kind: "upcoming",
      unit: "entries",
      // Plans that cannot be proven are not counted as normal obligations: reported apart.
      count: all.filter((i) => !i.uncertain).length,
      uncertainCount: all.filter((i) => i.uncertain).length,
      ...(moduleCoverage(s, "agenda") === "partial" ? { partial: true } : {}),
      target: { section: "agenda", personId: who, window },
    });
  }
  if (moduleAvailable(s, "events")) {
    out.push({
      kind: "pendingSettlements",
      unit: "events",
      count: settlementEvents(s, personId).length,
      ...(moduleCoverage(s, "events") === "partial" ? { partial: true } : {}),
      target: {
        section: "events",
        personId: who,
        status: "awaiting-settlement",
      },
    });
  }
  return out.filter((x) => x.count > 0 || (x.uncertainCount ?? 0) > 0);
}
