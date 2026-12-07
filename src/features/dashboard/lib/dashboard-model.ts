import type { SnapshotView } from "../../../shared/lib/snapshot-view";
import { monthOfDate, receiptMonth } from "./month";

export interface Totals {
  receivableCents: number;
  payableCents: number;
  netCents: number;
  overdueCents: number;
  undatedCents: number;
  scheduledCents: number;
  lifetimeReceivedCents: number;
  /** Received with no month reference: only in the lifetime total. */
  unreferencedReceivedCents: number;
}

export interface MonthRow {
  month: string;
  plannedCents: number;
  receivedCents: number;
  /** Subset of received whose month came from the linked installment, not the receipt date. */
  receivedByInstallmentCents: number;
  openCents: number;
  paidOutCents: number;
}

export interface PersonRow {
  personId: string;
  name: string;
  receivableCents: number;
  overdueCents: number;
  undatedCents: number;
  scheduledCents: number;
  payableCents: number;
}

export interface Provisional {
  receivableCents: number;
  payableCents: number;
  eventCount: number;
}

export interface DashboardModel {
  totals: Totals;
  months: MonthRow[];
  people: PersonRow[];
  provisional: Provisional;
}

const sum = <T>(items: T[], pick: (i: T) => number) =>
  items.reduce((acc, i) => acc + pick(i), 0);

/**
 * Pure aggregation over the snapshot. Totals come from individual debts and payables only;
 * debtGroups and provisional event amounts are never added (no double counting).
 * `personId` filters every collection to one person (creditor for payables).
 */
export function buildDashboard(
  s: SnapshotView,
  personId: string | null = null,
): DashboardModel {
  const mine = <T extends { personId: string }>(i: T) =>
    !personId || i.personId === personId;
  const debts = s.debts.filter(mine);
  const payables = s.payables.filter(
    (p) => !personId || p.creditorId === personId,
  );
  const installments = s.installments.filter(mine);
  const receipts = s.receipts.filter(mine);
  const payments = s.payments.filter(mine);

  const receivableCents = sum(debts, (d) => d.balanceCents);
  const payableCents = sum(payables, (p) => p.balanceCents);

  const monthMap = new Map<string, MonthRow>();
  const row = (month: string): MonthRow => {
    let r = monthMap.get(month);
    if (!r) {
      r = {
        month,
        plannedCents: 0,
        receivedCents: 0,
        receivedByInstallmentCents: 0,
        openCents: 0,
        paidOutCents: 0,
      };
      monthMap.set(month, r);
    }
    return r;
  };

  for (const i of installments) {
    const month = monthOfDate(i.dueDate); // unknown date: excluded from months
    if (!month) continue;
    const r = row(month);
    r.plannedCents += i.historicalExpectedCents ?? i.expectedCents;
    r.openCents += i.balanceCents;
  }
  let unreferencedReceivedCents = 0;
  for (const rc of receipts) {
    const { month, basis } = receiptMonth(rc);
    if (!month) {
      unreferencedReceivedCents += rc.amountCents;
      continue;
    }
    const r = row(month);
    r.receivedCents += rc.amountCents;
    if (basis === "installment-due")
      r.receivedByInstallmentCents += rc.amountCents;
  }
  for (const p of payments) {
    const month = monthOfDate(p.date) ?? p.referenceMonth;
    if (month) row(month).paidOutCents += p.amountCents;
  }

  const people = s.people
    .map<PersonRow>((p) => ({
      personId: p.id,
      name: p.name,
      receivableCents: sum(
        debts.filter((d) => d.personId === p.id),
        (d) => d.balanceCents,
      ),
      overdueCents: sum(
        debts.filter((d) => d.personId === p.id),
        (d) => d.overdueCents,
      ),
      undatedCents: sum(
        debts.filter((d) => d.personId === p.id),
        (d) => d.undatedCents,
      ),
      scheduledCents: sum(
        debts.filter((d) => d.personId === p.id),
        (d) => d.scheduledCents,
      ),
      payableCents: sum(
        payables.filter((x) => x.creditorId === p.id),
        (x) => x.balanceCents,
      ),
    }))
    .filter((p) => p.receivableCents !== 0 || p.payableCents !== 0)
    .sort((a, b) => a.name.localeCompare(b.name));

  const openEvents = s.events.filter(
    (e) => e.status !== "settled" && e.status !== "cancelled",
  );

  return {
    totals: {
      receivableCents,
      payableCents,
      netCents: receivableCents - payableCents,
      overdueCents: sum(debts, (d) => d.overdueCents),
      undatedCents: sum(debts, (d) => d.undatedCents),
      scheduledCents: sum(debts, (d) => d.scheduledCents),
      lifetimeReceivedCents: sum(receipts, (r) => r.amountCents),
      unreferencedReceivedCents,
    },
    months: [...monthMap.values()].sort((a, b) =>
      a.month.localeCompare(b.month),
    ),
    people,
    provisional: {
      receivableCents: sum(openEvents, (e) => e.provisionalReceivableCents),
      payableCents: sum(openEvents, (e) => e.provisionalPayableCents),
      eventCount: openEvents.length,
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
