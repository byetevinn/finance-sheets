import { sumKnown } from "../../../shared/lib/snapshot-view";
import type { AgendaGroupBy, AgendaItem, AgendaKind } from "./agenda-model";

/** Presentation helpers over built agenda items: grouping, per-day indexing, month math, calendar cells. */

export interface AgendaGroup {
  key: string;
  items: AgendaItem[];
}

export function groupAgenda(
  items: readonly AgendaItem[],
  by: AgendaGroupBy,
): AgendaGroup[] {
  const map = new Map<string, AgendaItem[]>();
  for (const x of items) {
    const key =
      by === "date"
        ? (x.date ?? "")
        : by === "person"
          ? (x.personId ?? "")
          : x.status;
    map.set(key, [...(map.get(key) ?? []), x]);
  }
  return [...map].map(([key, list]) => ({ key, items: list }));
}

/** Items by day (yyyy-mm-dd) for the calendar; the same array the agenda renders. */
export function itemsByDay(
  items: readonly AgendaItem[],
): Map<string, AgendaItem[]> {
  const map = new Map<string, AgendaItem[]>();
  for (const x of items)
    if (x.date) map.set(x.date, [...(map.get(x.date) ?? []), x]);
  return map;
}

export function shiftMonth(month: string, delta: number): string {
  const [y, m] = month.split("-").map(Number);
  const idx = y * 12 + (m - 1) + delta;
  return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, "0")}`;
}

/** Calendar cells for a month, Sunday first: null = padding, otherwise yyyy-mm-dd. */
export function calendarCells(month: string): (string | null)[] {
  const [y, m] = month.split("-").map(Number);
  const first = new Date(Date.UTC(y, m - 1, 1)).getUTCDay();
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const cells: (string | null)[] = Array(first).fill(null);
  for (let d = 1; d <= days; d++)
    cells.push(`${month}-${String(d).padStart(2, "0")}`);
  while (cells.length % 7) cells.push(null);
  return cells;
}

export interface DaySummary {
  /** Open balances of provable obligations; receivable and payable are never mixed. */
  receivable: { count: number; cents: number | null };
  payable: { count: number; cents: number | null };
  /** Receipts/payments with an effective date (realized movements). */
  realized: number;
  /** Obligations already settled (distinct from a dated receipt/payment). */
  settled: number;
  events: number;
  /** Plan-level doubts: listed, never counted in amounts. */
  uncertain: number;
  /** Any confirmed-past unsettled obligation. */
  overdue: boolean;
  total: number;
}

/** Por natureza: `false` = fonte incompleta (inclui dependência indireta), valor do dia desconhecido. */
export interface KnownKinds {
  receivable: boolean;
  payable: boolean;
}
export function summarizeDay(
  items: readonly AgendaItem[],
  known: KnownKinds = { receivable: true, payable: true },
): DaySummary {
  const open = (k: AgendaKind) =>
    items.filter((x) => x.kind === k && !x.settled && !x.uncertain);
  const r = open("receivable");
  const p = open("payable");
  return {
    receivable: {
      count: r.length,
      cents: known.receivable ? sumKnown(r.map((x) => x.amountCents)) : null,
    },
    payable: {
      count: p.length,
      cents: known.payable ? sumKnown(p.map((x) => x.amountCents)) : null,
    },
    realized: items.filter((x) => x.kind === "receipt" || x.kind === "payment")
      .length,
    settled: items.filter(
      (x) => (x.kind === "receivable" || x.kind === "payable") && x.settled,
    ).length,
    events: items.filter((x) => x.kind === "event").length,
    uncertain: items.filter((x) => x.uncertain && !x.settled).length,
    overdue: items.some((x) => x.status === "overdue" && !x.settled),
    total: items.length,
  };
}
