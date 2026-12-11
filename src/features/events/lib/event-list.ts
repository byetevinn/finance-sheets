import { requireModule } from "../../../domain/availability";
import { monthOf } from "../../../shared/lib/due-kind";
import { normalizeText } from "../../../shared/lib/normalize-text";
import type {
  EventView,
  SnapshotView,
} from "../../../shared/lib/snapshot-view";
import { eventCostCents, eventsOf } from "./event-model";

export interface EventFilters {
  query: string;
  status: string;
  kind: string;
  /** yyyy-mm; events overlapping that month. "none" = events without a known start date. */
  period: string;
}
export const NO_EVENT_FILTERS: EventFilters = {
  query: "",
  status: "",
  kind: "",
  period: "",
};
export const NO_START = "none";

export interface EventListRow {
  event: EventView;
  participantCount: number;
  /** Participants sheet complete: false makes the count a valid-rows lower bound, not a total. */
  participantsProven: boolean;
  /** Sum of the registered expenses; null while any amount or the source is unknown. */
  costCents: number | null;
  /** The event's own registered total differs from the sum of its expenses: shown, never fixed. */
  costDiverges: boolean;
}

export interface EventList {
  rows: EventListRow[];
  /** Before any filter: tells "nothing registered" from "no result". */
  total: number;
  statuses: string[];
  kinds: string[];
  months: string[];
  hasUndated: boolean;
}

const distinct = (xs: (string | null)[]) =>
  [...new Set(xs.filter((x): x is string => !!x))].sort();

/** Longest span expanded month by month; beyond it only the proven ends are offered. */
const MAX_SPAN_MONTHS = 36;

/** yyyy-mm months from `from` to `to`, inclusive; just the two ends when the span is huge. */
export function monthSpan(from: string, to: string): string[] {
  const [fy, fm] = from.split("-").map(Number);
  const [ty, tm] = to.split("-").map(Number);
  const count = (ty - fy) * 12 + (tm - fm) + 1;
  if (!(count >= 1)) return [from];
  if (count > MAX_SPAN_MONTHS) return [from, to];
  return Array.from({ length: count }, (_, i) => {
    const idx = fy * 12 + (fm - 1) + i;
    return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}`;
  });
}

/** An event overlaps `month` by its dates; a missing end counts as the start only. */
function overlaps(e: EventView, month: string): boolean {
  const from = monthOf(e.startDate);
  if (!from) return false;
  const to = monthOf(e.endDate) ?? from;
  return month >= from && month <= (to < from ? from : to);
}

/**
 * Searchable/filterable list of events. Text matches name, origin/destination and kind (already
 * privacy-projected), never amounts. Unknown dates are neither guessed nor dropped: they match the
 * "no known date" period and stay visible without period filter. Costs reuse the detail model's
 * source-validity rule instead of a parallel calculation.
 */
export function buildEventList(
  s: SnapshotView,
  f: EventFilters,
  base: EventView[] = eventsOf(s),
): EventList {
  requireModule(s, "events");
  const q = normalizeText(f.query);
  const rows = base
    .filter(
      (e) =>
        (!f.status || e.status === f.status) &&
        (!f.kind || e.kind === f.kind) &&
        (!f.period ||
          (f.period === NO_START
            ? !monthOf(e.startDate)
            : overlaps(e, f.period))) &&
        (!q ||
          normalizeText(
            [e.name, e.origin, e.destination, e.kind].filter(Boolean).join(" "),
          ).includes(q)),
    )
    .map<EventListRow>((event) => {
      const costCents = eventCostCents(s, event.id);
      return {
        event,
        participantCount: s.participants.filter((p) => p.eventId === event.id)
          .length,
        participantsProven:
          !s.availability?.incomplete?.includes("participants"),
        costCents,
        costDiverges:
          costCents !== null &&
          event.totalCents !== null &&
          event.totalCents !== costCents,
      };
    });
  const months = new Set<string>();
  for (const e of base) {
    const from = monthOf(e.startDate);
    if (from) {
      const to = monthOf(e.endDate);
      for (const m of monthSpan(from, to && to >= from ? to : from))
        months.add(m);
    }
  }
  return {
    rows,
    total: base.length,
    statuses: distinct(base.map((e) => e.status)),
    kinds: distinct(base.map((e) => e.kind)),
    months: [...months].sort(),
    hasUndated: base.some((e) => !monthOf(e.startDate)),
  };
}
