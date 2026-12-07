import { monthOf } from "../../../shared/lib/due-kind";
import type {
  AgreementView,
  DebtGroupView,
  DebtView,
  HistoryView,
  InstallmentView,
  ReceiptView,
  SnapshotView,
} from "../../../shared/lib/snapshot-view";

export type DebtBucket = "overdue" | "undated" | "scheduled" | "paid";

export interface ReceivableFilters {
  personId: string;
  bucket: DebtBucket | "";
  month: string;
}

export interface DebtRow {
  debt: DebtView;
  personName: string;
  group: DebtGroupView | null;
  installments: InstallmentView[];
  receipts: ReceiptView[];
  agreements: AgreementView[];
  history: HistoryView[];
  /** Expected balance = original + adjustment - received. Divergences are shown, never corrected. */
  expectedBalanceCents: number;
  diverges: boolean;
  overpaidCents: number;
}

export interface ReceivablesModel {
  rows: DebtRow[];
  totals: {
    balanceCents: number;
    overdueCents: number;
    undatedCents: number;
    scheduledCents: number;
  };
  months: string[];
}

export const NO_FILTERS: ReceivableFilters = {
  personId: "",
  bucket: "",
  month: "",
};

export function debtBuckets(d: DebtView): DebtBucket[] {
  const out: DebtBucket[] = [];
  if (d.overdueCents > 0) out.push("overdue");
  if (d.undatedCents > 0) out.push("undated");
  if (d.scheduledCents > 0) out.push("scheduled");
  if (d.balanceCents <= 0) out.push("paid");
  return out;
}

const sum = <T>(xs: T[], f: (x: T) => number) =>
  xs.reduce((a, x) => a + f(x), 0);

export function buildReceivables(
  s: SnapshotView,
  f: ReceivableFilters = NO_FILTERS,
): ReceivablesModel {
  const names = new Map(s.people.map((p) => [p.id, p.name]));
  const groups = new Map(s.debtGroups.map((g) => [g.id, g]));
  const all: DebtRow[] = s.debts.map((debt) => {
    const installments = s.installments
      .filter((i) => i.debtId === debt.id)
      .sort((a, b) => a.version - b.version || a.number - b.number);
    const agreements = s.agreements
      .filter((a) => a.obligationId === debt.id)
      .sort((a, b) => a.version - b.version);
    const expected =
      debt.originalCents + debt.adjustmentCents - debt.receivedCents;
    return {
      debt,
      personName: names.get(debt.personId) ?? debt.personId,
      group: debt.groupId ? (groups.get(debt.groupId) ?? null) : null,
      installments,
      receipts: s.receipts.filter((r) => r.debtId === debt.id),
      agreements,
      history: s.history.filter((h) => h.debtId === debt.id),
      expectedBalanceCents: expected,
      diverges: expected !== debt.balanceCents,
      overpaidCents: debt.balanceCents < 0 ? -debt.balanceCents : 0,
    };
  });

  const monthsOf = (r: DebtRow) => [
    ...r.installments.map((i) => monthOf(i.dueDate)),
    ...r.receipts.map((x) => monthOf(x.date) ?? x.referenceMonth),
  ];
  const months = [
    ...new Set(all.flatMap(monthsOf).filter((m): m is string => !!m)),
  ].sort();

  const rows = all.filter(
    (r) =>
      (!f.personId || r.debt.personId === f.personId) &&
      (!f.bucket || debtBuckets(r.debt).includes(f.bucket)) &&
      (!f.month || monthsOf(r).includes(f.month)),
  );

  return {
    rows,
    months,
    totals: {
      balanceCents: sum(rows, (r) => r.debt.balanceCents),
      overdueCents: sum(rows, (r) => r.debt.overdueCents),
      undatedCents: sum(rows, (r) => r.debt.undatedCents),
      scheduledCents: sum(rows, (r) => r.debt.scheduledCents),
    },
  };
}
