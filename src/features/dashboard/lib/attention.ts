import { sumKnown, type SnapshotView } from "../../../shared/lib/snapshot-view";
import {
  buildAgenda,
  shiftMonth,
  type AgendaItem,
} from "../../agenda/lib/agenda-model";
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

export interface AttentionItem {
  kind: AttentionKind;
  count: number;
  /** Informative amount of the same population (null = unknown; never shown as zero). */
  cents?: number | null;
  /** Where the drill-down lands, with the filter that reproduces exactly this population. */
  target: SearchTarget;
}

export const UPCOMING_DAYS = 7;

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Unsettled receivable/payable entries dated from today up to `days` ahead (never overdue ones). */
export function upcomingItems(
  s: SnapshotView,
  today: string,
  days = UPCOMING_DAYS,
): AgendaItem[] {
  const month = today.slice(0, 7);
  const end = addDays(today, days);
  const seen = new Map<string, AgendaItem>();
  for (const m of [month, shiftMonth(month, 1)])
    for (const it of buildAgenda(s, m, today).items) seen.set(it.id, it);
  return [...seen.values()].filter(
    (it) =>
      (it.kind === "receivable" || it.kind === "payable") &&
      !it.settled &&
      it.date !== null &&
      it.date >= today &&
      it.date <= end,
  );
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
  const debts = s.debts.filter((d) => !personId || d.personId === personId);
  const payables = buildPayables(s, today).rows.filter(
    (r) => !personId || r.payable.creditorId === personId,
  );
  const pick = <T>(xs: T[], cents: (x: T) => number | null) => ({
    count: xs.length,
    cents: sumKnown(xs.map(cents)),
  });
  const overdueDebts = debts.filter((d) => debtBuckets(d).includes("overdue"));
  const undatedDebts = debts.filter((d) => debtBuckets(d).includes("undated"));
  const late = payables.filter((r) => r.bucket === "late");
  const undatedPay = payables.filter((r) => r.bucket === "undated");
  const upcoming = upcomingItems(s, today).filter(
    (it) => !personId || it.personId === personId,
  );
  const settlements = s.events.filter(
    (e) =>
      e.status === "awaiting-settlement" &&
      (!personId ||
        e.ownerId === personId ||
        s.participants.some(
          (p) => p.eventId === e.id && p.personId === personId,
        )),
  );
  const out: AttentionItem[] = [
    {
      kind: "overdueReceivables",
      ...pick(overdueDebts, (d) => d.overdueCents),
      target: {
        section: "receivables",
        bucket: "overdue",
        personId: personId ?? undefined,
      },
    },
    {
      kind: "overduePayables",
      ...pick(late, (r) => r.payable.balanceCents),
      target: {
        section: "payables",
        bucket: "late",
        creditorId: personId ?? undefined,
      },
    },
    {
      kind: "upcoming",
      count: upcoming.length,
      target: { section: "agenda" },
    },
    {
      kind: "undatedReceivables",
      ...pick(undatedDebts, (d) => d.undatedCents),
      target: {
        section: "receivables",
        bucket: "undated",
        personId: personId ?? undefined,
      },
    },
    {
      kind: "undatedPayables",
      ...pick(undatedPay, (r) => r.payable.balanceCents),
      target: {
        section: "payables",
        bucket: "undated",
        creditorId: personId ?? undefined,
      },
    },
    {
      kind: "pendingSettlements",
      count: settlements.length,
      target: { section: "events" },
    },
  ];
  return out.filter((x) => x.count > 0);
}
