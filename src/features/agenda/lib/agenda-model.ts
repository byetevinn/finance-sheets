import { requireModule } from "../../../domain/availability";
import {
  dueKind,
  isLate,
  monthOf,
  type DueKind,
} from "../../../shared/lib/due-kind";
import { sumKnown } from "../../../shared/lib/snapshot-view";
import type { Iso, SnapshotView } from "../../../shared/lib/snapshot-view";
import { planStateOf } from "../../receivables/copy/plan-state";

export type AgendaKind =
  "receivable" | "receipt" | "payable" | "payment" | "event";
export type AgendaStatus =
  "paid" | "pending" | "overdue" | "undated" | "provisional";
/** Type filter: receipts follow receivables, payments follow payables. */
export type AgendaType = "" | "receive" | "pay" | "event";
export type AgendaGroupBy = "date" | "person" | "status";

export interface AgendaFilters {
  type: AgendaType;
  personId: string;
}
export const NO_AGENDA_FILTERS: AgendaFilters = { type: "", personId: "" };

export interface AgendaItem {
  id: string;
  kind: AgendaKind;
  /** Existing date only; undated items live in `undated` and are never given a date. */
  date: Iso;
  dueKind: DueKind;
  personId: string | null;
  personName: string | null;
  title: string | null;
  /** Open balance for an unsettled obligation; expected/paid amount for realized or settled ones. */
  amountCents: number | null;
  status: AgendaStatus;
  /** Realized (receipt/payment) or settled: informative only, never part of a scheduled total. */
  settled: boolean;
  installmentNumber: number | null;
  expectedCents: number | null;
  receivedCents: number | null;
}

export interface AgendaTotals {
  /** Open balances still to receive/pay among the shown (unsettled) obligations; kinds never mixed. */
  receivableCents: number | null;
  payableCents: number | null;
  /** Realized in the month. */
  receivedCents: number | null;
  paidCents: number | null;
}

export interface Agenda {
  /** Dated items of the month, chronological. */
  items: AgendaItem[];
  /** Obligations without a date; independent of the month. */
  undated: AgendaItem[];
  totals: AgendaTotals;
}

const inType = (k: AgendaKind, type: AgendaType): boolean =>
  !type ||
  (type === "receive" && (k === "receivable" || k === "receipt")) ||
  (type === "pay" && (k === "payable" || k === "payment")) ||
  (type === "event" && k === "event");

/**
 * Local agenda from existing dates only. One entry per installment/payable (its balance), plus one per
 * dated receipt/payment (realized) and per event start. Unsettled balances and realized amounts are
 * different kinds and never summed together; inactive plan versions and group rows are not entries,
 * so nothing is counted twice. `month` is yyyy-mm.
 */
export function buildAgenda(
  s: SnapshotView,
  month: string,
  today: string,
  f: AgendaFilters = NO_AGENDA_FILTERS,
): Agenda {
  requireModule(s, "agenda");
  const names = new Map(s.people.map((p) => [p.id, p.name]));
  const nameOf = (id: string | null) => (id ? (names.get(id) ?? null) : null);
  const all: AgendaItem[] = [];

  for (const i of s.installments) {
    if (planStateOf(i) === "inactive") continue;
    const kind = dueKind(i.dueDate, i.datePrecision);
    const debt = s.debts.find((d) => d.id === i.debtId);
    const settled = i.balanceCents === 0;
    all.push({
      id: `i:${i.id}`,
      kind: "receivable",
      date: i.dueDate,
      dueKind: kind,
      personId: i.personId,
      personName: nameOf(i.personId),
      title: debt?.description ?? null,
      amountCents: settled ? i.expectedCents : i.balanceCents,
      status: settled
        ? "paid"
        : !i.dueDate
          ? "undated"
          : isLate(kind, i.dueDate, today)
            ? "overdue"
            : "pending",
      settled,
      installmentNumber: i.number,
      expectedCents: i.expectedCents,
      receivedCents: i.receivedCents,
    });
  }
  for (const p of s.payables) {
    const kind = dueKind(p.dueDate, p.datePrecision);
    const settled = p.balanceCents !== null && p.balanceCents <= 0;
    all.push({
      id: `a:${p.id}`,
      kind: "payable",
      date: p.dueDate,
      dueKind: kind,
      personId: p.creditorId,
      personName: nameOf(p.creditorId),
      title: p.description,
      amountCents: settled ? p.originalCents : p.balanceCents,
      status: settled
        ? "paid"
        : !p.dueDate
          ? "undated"
          : isLate(kind, p.dueDate, today)
            ? "overdue"
            : "pending",
      settled,
      installmentNumber: p.installmentNumber,
      expectedCents: p.originalCents,
      receivedCents: p.paidCents,
    });
  }
  for (const r of s.receipts) {
    if (!r.date) continue; // no real date: it only counts inside its installment
    const debt = s.debts.find((d) => d.id === r.debtId);
    all.push({
      id: `r:${r.id}`,
      kind: "receipt",
      date: r.date,
      dueKind: "confirmed",
      personId: r.personId,
      personName: nameOf(r.personId),
      title: debt?.description ?? null,
      amountCents: r.amountCents,
      status: "paid",
      settled: true,
      installmentNumber: null,
      expectedCents: null,
      receivedCents: r.amountCents,
    });
  }
  for (const p of s.payments) {
    if (!p.date) continue;
    const payable = s.payables.find((x) => x.id === p.payableId);
    all.push({
      id: `p:${p.id}`,
      kind: "payment",
      date: p.date,
      dueKind: "confirmed",
      personId: p.personId,
      personName: nameOf(p.personId),
      title: payable?.description ?? null,
      amountCents: p.amountCents,
      status: "paid",
      settled: true,
      installmentNumber: null,
      expectedCents: null,
      receivedCents: p.amountCents,
    });
  }
  for (const e of s.events) {
    if (!e.startDate || e.status === "cancelled") continue;
    const involved =
      e.ownerId === f.personId ||
      s.participants.some(
        (p) => p.eventId === e.id && p.personId === f.personId,
      );
    if (f.personId && !involved) continue;
    all.push({
      id: `e:${e.id}`,
      kind: "event",
      date: e.startDate,
      dueKind: "confirmed",
      personId: e.ownerId,
      personName: nameOf(e.ownerId),
      title: e.name,
      amountCents: null, // provisional event balances never enter any total
      status: e.status === "settled" ? "paid" : "provisional",
      settled: true,
      installmentNumber: null,
      expectedCents: null,
      receivedCents: null,
    });
  }

  const visible = all.filter(
    (x) =>
      inType(x.kind, f.type) &&
      (x.kind === "event" || !f.personId || x.personId === f.personId),
  );
  const items = visible
    .filter((x) => monthOf(x.date) === month)
    .sort(
      (a, b) =>
        (a.date ?? "").localeCompare(b.date ?? "") || a.id.localeCompare(b.id),
    );
  const undated = visible.filter(
    (x) => !x.date && x.status === "undated" && !x.settled,
  );
  const unsettled = (k: AgendaKind) =>
    [...items, ...undated].filter((x) => x.kind === k && !x.settled);
  return {
    items,
    undated,
    totals: {
      receivableCents: sumKnown(
        unsettled("receivable").map((x) => x.amountCents),
      ),
      payableCents: sumKnown(unsettled("payable").map((x) => x.amountCents)),
      receivedCents: sumKnown(
        items.filter((x) => x.kind === "receipt").map((x) => x.amountCents),
      ),
      paidCents: sumKnown(
        items.filter((x) => x.kind === "payment").map((x) => x.amountCents),
      ),
    },
  };
}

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
