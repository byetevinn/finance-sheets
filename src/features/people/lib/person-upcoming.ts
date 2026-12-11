import { moduleAvailable } from "../../../domain/availability";
import type { SnapshotView } from "../../../shared/lib/snapshot-view";
import { buildAgenda, type AgendaItem } from "../../agenda/lib/agenda-model";

export type Upcoming =
  | { state: "unavailable" }
  | {
      state: "ready";
      /** Dated, unsettled, not yet due (today or later); chronological. */
      items: AgendaItem[];
      /** Open obligations of the person with no date: counted, never given a date. */
      undatedCount: number;
    };

const WINDOW_MONTHS = 3;
const LIMIT = 6;

/** yyyy-mm of `today` shifted by `n` months, from calendar parts (no timezone). */
function shiftMonth(today: string, n: number): string {
  const total =
    Number(today.slice(0, 4)) * 12 + Number(today.slice(5, 7)) - 1 + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, "0")}`;
}

/**
 * Next due dates of one person from the existing agenda rules (inactive plans and group rows are
 * not entries, so nothing is counted twice). Receivables and payables stay separate kinds.
 */
export function upcomingOf(
  s: SnapshotView,
  personId: string,
  today: string,
): Upcoming {
  if (!moduleAvailable(s, "agenda")) return { state: "unavailable" };
  const items: AgendaItem[] = [];
  let undated: AgendaItem[] = [];
  for (let n = 0; n < WINDOW_MONTHS; n++) {
    const agenda = buildAgenda(s, shiftMonth(today, n), today, {
      type: "",
      personId,
    });
    if (n === 0) undated = agenda.undated;
    items.push(...agenda.items);
  }
  const open = (i: AgendaItem) =>
    (i.kind === "receivable" || i.kind === "payable") && !i.settled;
  return {
    state: "ready",
    items: items
      .filter((i) => open(i) && i.date !== null && i.date >= today)
      .sort(
        (a, b) =>
          (a.date ?? "").localeCompare(b.date ?? "") ||
          a.id.localeCompare(b.id),
      )
      .slice(0, LIMIT),
    undatedCount: undated.filter(open).length,
  };
}
