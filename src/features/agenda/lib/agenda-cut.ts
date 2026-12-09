import type { SnapshotView } from "../../../shared/lib/snapshot-view";
import { buildAgenda, type AgendaItem } from "./agenda-model";
import { shiftMonth } from "./agenda-days";

/** Exact population behind a dashboard drill-down: open obligations dated inside an interval. */
export interface AgendaCut {
  /** Inclusive yyyy-mm-dd bounds; may cross a month or year boundary. */
  from: string;
  to: string;
  /** Debtor/creditor; empty = everyone. */
  personId: string;
}

/**
 * Unsettled receivable/payable entries whose existing date falls inside the cut (never undated, never
 * realized receipts/payments or events). Uncertain plans are kept and flagged, so callers can count
 * and total them separately. Single source for the dashboard count and the agenda it opens.
 */
export function cutItems(
  s: SnapshotView,
  today: string,
  cut: AgendaCut,
): AgendaItem[] {
  const seen = new Map<string, AgendaItem>();
  for (
    let m = cut.from.slice(0, 7);
    m <= cut.to.slice(0, 7);
    m = shiftMonth(m, 1)
  )
    for (const it of buildAgenda(s, m, today, {
      type: "",
      personId: cut.personId,
    }).items)
      seen.set(it.id, it);
  return [...seen.values()].filter(
    (it) =>
      (it.kind === "receivable" || it.kind === "payable") &&
      !it.settled &&
      it.date !== null &&
      it.date >= cut.from &&
      it.date <= cut.to,
  );
}
