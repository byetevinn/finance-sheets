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
      months.add(from);
      const to = monthOf(e.endDate);
      if (to && to >= from) months.add(to);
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
