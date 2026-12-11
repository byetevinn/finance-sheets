import {
  indicatorsKnown,
  isUncertain,
  moduleCoverage,
  requireModule,
  type SheetKey,
} from "../../../domain/availability";
import {
  dueKind,
  isLate,
  monthOf,
  type DueKind,
} from "../../../shared/lib/due-kind";
import { sumKnown } from "../../../shared/lib/snapshot-view";
import type { Iso, SnapshotView } from "../../../shared/lib/snapshot-view";
import { planStateOf } from "../../../domain/plan-state";
import type { KnownKinds } from "./agenda-days";
import { uncertainInstallments, type PlanUncertainty } from "./agenda-plans";

export type AgendaKind =
  "receivable" | "receipt" | "payable" | "payment" | "event";
export type AgendaStatus =
  "paid" | "pending" | "overdue" | "undated" | "provisional" | "unknown";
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
  /** Plan-level doubt (F2): listed and flagged, never summed. */
  uncertain: PlanUncertainty | null;
}

export interface AgendaTotals {
  /** Open balances still to receive/pay among the shown (unsettled) obligations; kinds never mixed. */
  receivableCents: number | null;
  payableCents: number | null;
  /** Realized in the month. */
  receivedCents: number | null;
  paidCents: number | null;
  /** Receivable rows left out of the totals because their plan cannot be proven (count, no amount). */
  uncertainCount: number;
}

export interface Agenda {
  /** Dated items of the month, chronological. */
  items: AgendaItem[];
  /** Obligations without a date; independent of the month. */
  undated: AgendaItem[];
  /** Cobertura incompleta: itens validados apenas; totais desconhecidos. */
  partial: boolean;
  /** Cobertura transitiva por natureza (receber/pagar), usada em totais e subtotais diários. */
  known: KnownKinds;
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
  const doubtful = uncertainInstallments(s);

  for (const i of s.installments) {
    if (planStateOf(i) === "inactive") continue;
    const kind = dueKind(i.dueDate, i.datePrecision);
    const debt = s.debts.find((d) => d.id === i.debtId);
    const doubt = doubtful.get(i.id) ?? null;
    // Incerteza de cobertura: o estado financeiro é indeterminado (data e natureza seguem provadas).
    const indeterminate = doubt === "coverage";
    const settled = !indeterminate && i.balanceCents === 0;
    all.push({
      id: `i:${i.id}`,
      kind: "receivable",
      date: i.dueDate,
      dueKind: kind,
      personId: i.personId,
      personName: nameOf(i.personId),
      title: debt?.description ?? null,
      amountCents: settled ? i.expectedCents : i.balanceCents,
      status: indeterminate
        ? "unknown"
        : settled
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
      uncertain: doubt,
    });
  }
  for (const p of s.payables) {
    const kind = dueKind(p.dueDate, p.datePrecision);
    const indeterminate = isUncertain(s, "payables", p.id);
    const settled =
      !indeterminate && p.balanceCents !== null && p.balanceCents <= 0;
    all.push({
      id: `a:${p.id}`,
      kind: "payable",
      date: p.dueDate,
      dueKind: kind,
      personId: p.creditorId,
      personName: nameOf(p.creditorId),
      title: p.description,
      amountCents: settled ? p.originalCents : p.balanceCents,
      status: indeterminate
        ? "unknown"
        : settled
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
      uncertain: indeterminate ? "coverage" : null,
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
      uncertain: null,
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
      uncertain: null,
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
      uncertain: null,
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
    (x) =>
      !x.date &&
      (x.status === "undated" || x.status === "unknown") &&
      !x.settled,
  );
  const listed = [...items, ...undated];
  const unsettled = (k: AgendaKind) =>
    listed.filter((x) => x.kind === k && !x.settled && !x.uncertain);
  // Fonte incompleta: totais ficam desconhecidos; a lista traz só registros validados.
  const sumOf = (keys: SheetKey[], values: (number | null)[]) =>
    indicatorsKnown(s, ...keys) ? sumKnown(values) : null;
  const known: KnownKinds = {
    receivable: indicatorsKnown(s, "installments"),
    payable: indicatorsKnown(s, "payables"),
  };
  return {
    items,
    undated,
    partial:
      moduleCoverage(s, "agenda") !== "available" ||
      !known.receivable ||
      !known.payable,
    known,
    totals: {
      receivableCents: sumOf(
        ["installments"],
        unsettled("receivable").map((x) => x.amountCents),
      ),
      payableCents: sumOf(
        ["payables"],
        unsettled("payable").map((x) => x.amountCents),
      ),
      receivedCents: sumOf(
        ["receipts", "installments"],
        items.filter((x) => x.kind === "receipt").map((x) => x.amountCents),
      ),
      paidCents: sumOf(
        ["payments"],
        items.filter((x) => x.kind === "payment").map((x) => x.amountCents),
      ),
      uncertainCount: listed.filter((x) => x.uncertain && !x.settled).length,
    },
  };
}

export {
  calendarCells,
  groupAgenda,
  itemsByDay,
  shiftMonth,
  summarizeDay,
  type AgendaGroup,
  type DaySummary,
} from "./agenda-days";
