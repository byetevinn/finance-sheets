import {
  indicatorCoverage,
  indicatorsKnown,
  requireModule,
} from "../../../domain/availability";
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
  /** Alguma fonte incompleta: valores dependentes ficam desconhecidos, nunca zero nem soma parcial. */
  partial: boolean;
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

  const ok = (...keys: Parameters<typeof indicatorsKnown>[1][]) =>
    indicatorsKnown(s, ...keys);
  const sum = (
    keys: Parameters<typeof indicatorsKnown>[1][],
    v: (number | null)[],
  ) => (ok(...keys) ? sumKnown(v) : null);
  const zero = (...keys: Parameters<typeof indicatorsKnown>[1][]) =>
    ok(...keys) ? 0 : null;
  const open = openTotals(f);
  const dueOf = new Map(f.installments.map((i) => [i.id, i.dueDate]));

  const rows = new Map<string, MonthRow>();
  for (const m of monthlyTotals(f)) {
    rows.set(m.month, {
      month: m.month,
      plannedCents: m.forecastCents,
      receivedCents: m.receivedCents,
      receivedByInstallmentCents: zero("receipts", "installments"),
      openCents: m.openCents,
      paidOutCents: zero("payments"),
    });
  }
  const row = (month: string): MonthRow => {
    let r = rows.get(month);
    if (!r) {
      r = {
        month,
        plannedCents: zero("installments"),
        receivedCents: zero("receipts", "installments"),
        receivedByInstallmentCents: zero("receipts", "installments"),
        openCents: zero("installments"),
        paidOutCents: zero("payments"),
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
    row(month).receivedByInstallmentCents = sum(
      ["receipts", "installments"],
      amounts,
    );
  }

  const paid = new Map<string, (number | null)[]>();
  for (const p of f.payments) {
    const month = monthOfDate(p.date) ?? p.referenceMonth;
    if (month) paid.set(month, [...(paid.get(month) ?? []), p.amountCents]);
  }
  for (const [month, amounts] of paid)
    row(month).paidOutCents = sum(["payments"], amounts);

  const people = s.people
    .map<PersonRow>((p) => {
      const mine = f.debts.filter((d) => d.personId === p.id);
      return {
        personId: p.id,
        name: p.name,
        receivableCents: sum(
          ["debts"],
          mine.map((d) => d.balanceCents),
        ),
        overdueCents: sum(
          ["debts"],
          mine.map((d) => d.overdueCents),
        ),
        undatedCents: sum(
          ["debts"],
          mine.map((d) => d.undatedCents),
        ),
        scheduledCents: sum(
          ["debts"],
          mine.map((d) => d.scheduledCents),
        ),
        payableCents: sum(
          ["payables"],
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
      overdueCents: sum(
        ["debts"],
        f.debts.map((d) => d.overdueCents),
      ),
      undatedCents: sum(
        ["debts"],
        f.debts.map((d) => d.undatedCents),
      ),
      scheduledCents: sum(
        ["debts"],
        f.debts.map((d) => d.scheduledCents),
      ),
      lifetimeReceivedCents: sum(
        ["receipts"],
        f.receipts.map((r) => r.amountCents),
      ),
      unreferencedReceivedCents: sum(
        ["receipts", "installments"],
        unreferenced,
      ),
    },
    months: [...rows.values()].sort((a, b) => a.month.localeCompare(b.month)),
    people,
    provisional: {
      receivableCents: sum(
        ["events"],
        activeEvents.map((e) => e.provisionalReceivableCents),
      ),
      payableCents: sum(
        ["events"],
        activeEvents.map((e) => e.provisionalPayableCents),
      ),
      eventCount: activeEvents.length,
    },
    partial:
      indicatorCoverage(
        s,
        "debts",
        "receipts",
        "installments",
        "payables",
        "payments",
        "events",
      ) !== "available",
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
