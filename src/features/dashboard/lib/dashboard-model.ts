import { requireModule } from "../../../domain/availability";
import { monthlyTotals } from "../../../domain/monthly";
import { openTotals } from "../../../domain/selectors";
import { sumKnown, type SnapshotView } from "../../../shared/lib/snapshot-view";
import { monthOfDate } from "../../../shared/lib/month";

/** Every money field is integer cents or null (unknown); unknown components make a total unknown. */
export interface Totals {
  receivableCents: number | null;
  payableCents: number | null;
  netCents: number | null;
  overdueCents: number | null;
  undatedCents: number | null;
  scheduledCents: number | null;
  lifetimeReceivedCents: number | null;
  /** Received with neither a date nor a linked due date: only in the lifetime total. */
  unreferencedReceivedCents: number | null;
}

export interface MonthRow {
  month: string;
  plannedCents: number | null;
  receivedCents: number | null;
  /** Subset of received dated through the linked installment's due date instead of the receipt date. */
  receivedByInstallmentCents: number | null;
  openCents: number | null;
  paidOutCents: number | null;
}

export interface PersonRow {
  personId: string;
  name: string | null;
  receivableCents: number | null;
  overdueCents: number | null;
  undatedCents: number | null;
  scheduledCents: number | null;
  payableCents: number | null;
}

export interface Provisional {
  receivableCents: number | null;
  payableCents: number | null;
  eventCount: number;
}

export interface DashboardModel {
  totals: Totals;
  months: MonthRow[];
  people: PersonRow[];
  provisional: Provisional;
}

/**
 * Presentation aggregation. Open totals and the monthly series come from the domain rules
 * (individual debts only, never groups or provisional event amounts). `personId` filters
 * every collection to one person (creditor for payables).
 */
export function buildDashboard(
  s: SnapshotView,
  personId: string | null = null,
): DashboardModel {
  requireModule(s, "dashboard");
  const f: SnapshotView = personId
    ? {
        ...s,
        debts: s.debts.filter((d) => d.personId === personId),
        payables: s.payables.filter((p) => p.creditorId === personId),
        installments: s.installments.filter((i) => i.personId === personId),
        receipts: s.receipts.filter((r) => r.personId === personId),
        payments: s.payments.filter((p) => p.personId === personId),
      }
    : s;

  const open = openTotals(f);
  const dueOf = new Map(f.installments.map((i) => [i.id, i.dueDate]));

  const rows = new Map<string, MonthRow>();
  for (const m of monthlyTotals(f)) {
    rows.set(m.month, {
      month: m.month,
      plannedCents: m.forecastCents,
      receivedCents: m.receivedCents,
      receivedByInstallmentCents: 0,
      openCents: m.openCents,
      paidOutCents: 0,
    });
  }
  const row = (month: string): MonthRow => {
    let r = rows.get(month);
    if (!r) {
      r = {
        month,
        plannedCents: 0,
        receivedCents: 0,
        receivedByInstallmentCents: 0,
        openCents: 0,
        paidOutCents: 0,
      };
      rows.set(month, r);
    }
    return r;
  };

  const viaInstallment = new Map<string, (number | null)[]>();
  const unreferenced: (number | null)[] = [];
  for (const rc of f.receipts) {
    if (rc.date) continue;
    const due = rc.installmentId ? dueOf.get(rc.installmentId) : null;
    if (!due) {
      unreferenced.push(rc.amountCents);
      continue;
    }
    const month = due.slice(0, 7);
    viaInstallment.set(month, [
      ...(viaInstallment.get(month) ?? []),
      rc.amountCents,
    ]);
  }
  for (const [month, amounts] of viaInstallment) {
    row(month).receivedByInstallmentCents = sumKnown(amounts);
  }

  const paid = new Map<string, (number | null)[]>();
  for (const p of f.payments) {
    const month = monthOfDate(p.date) ?? p.referenceMonth;
    if (month) paid.set(month, [...(paid.get(month) ?? []), p.amountCents]);
  }
  for (const [month, amounts] of paid)
    row(month).paidOutCents = sumKnown(amounts);

  const people = s.people
    .map<PersonRow>((p) => {
      const mine = f.debts.filter((d) => d.personId === p.id);
      return {
        personId: p.id,
        name: p.name,
        receivableCents: sumKnown(mine.map((d) => d.balanceCents)),
        overdueCents: sumKnown(mine.map((d) => d.overdueCents)),
        undatedCents: sumKnown(mine.map((d) => d.undatedCents)),
        scheduledCents: sumKnown(mine.map((d) => d.scheduledCents)),
        payableCents: sumKnown(
          f.payables
            .filter((x) => x.creditorId === p.id)
            .map((x) => x.balanceCents),
        ),
      };
    })
    .filter((p) => p.receivableCents !== 0 || p.payableCents !== 0)
    .sort((a, b) => (a.name ?? "").localeCompare(b.name ?? ""));

  const activeEvents = s.events.filter(
    (e) => e.status !== "settled" && e.status !== "cancelled",
  );

  return {
    totals: {
      receivableCents: open.receivableCents,
      payableCents: open.payableCents,
      netCents: open.netCents,
      overdueCents: sumKnown(f.debts.map((d) => d.overdueCents)),
      undatedCents: sumKnown(f.debts.map((d) => d.undatedCents)),
      scheduledCents: sumKnown(f.debts.map((d) => d.scheduledCents)),
      lifetimeReceivedCents: sumKnown(f.receipts.map((r) => r.amountCents)),
      unreferencedReceivedCents: sumKnown(unreferenced),
    },
    months: [...rows.values()].sort((a, b) => a.month.localeCompare(b.month)),
    people,
    provisional: {
      receivableCents: sumKnown(
        activeEvents.map((e) => e.provisionalReceivableCents),
      ),
      payableCents: sumKnown(
        activeEvents.map((e) => e.provisionalPayableCents),
      ),
      eventCount: activeEvents.length,
    },
  };
}

/** Latest month with records that is not after the current month; else the latest one. */
export function defaultMonth(
  months: MonthRow[],
  todayMonth: string,
): MonthRow | undefined {
  const upToNow = months.filter((m) => m.month <= todayMonth);
  return upToNow[upToNow.length - 1] ?? months[months.length - 1];
}
