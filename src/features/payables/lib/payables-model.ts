import {
  dueKind,
  isLate,
  monthOf,
  type DueKind,
} from "../../../shared/lib/due-kind";
import type {
  PayableView,
  PaymentView,
  SnapshotView,
} from "../../../shared/lib/snapshot-view";

export type PayableBucket = "late" | "undated" | "open" | "paid";

export interface PayableFilters {
  creditorId: string;
  bucket: PayableBucket | "";
  month: string;
}

export interface PayableRow {
  payable: PayableView;
  creditorName: string;
  payments: PaymentView[];
  kind: DueKind;
  bucket: PayableBucket;
  expectedBalanceCents: number;
  diverges: boolean;
  overpaidCents: number;
}

export const NO_PAYABLE_FILTERS: PayableFilters = {
  creditorId: "",
  bucket: "",
  month: "",
};

export function buildPayables(
  s: SnapshotView,
  today: string,
  f: PayableFilters = NO_PAYABLE_FILTERS,
) {
  const names = new Map(s.people.map((p) => [p.id, p.name]));
  const all: PayableRow[] = s.payables.map((payable) => {
    const kind = dueKind(payable.dueDate, payable.datePrecision);
    const expected =
      payable.originalCents + payable.adjustmentCents - payable.paidCents;
    const bucket: PayableBucket =
      payable.balanceCents <= 0
        ? "paid"
        : isLate(kind, payable.dueDate, today)
          ? "late"
          : kind === "none"
            ? "undated"
            : "open";
    return {
      payable,
      creditorName: names.get(payable.creditorId) ?? payable.creditorId,
      payments: s.payments.filter((p) => p.payableId === payable.id),
      kind,
      bucket,
      expectedBalanceCents: expected,
      diverges: expected !== payable.balanceCents,
      overpaidCents: payable.balanceCents < 0 ? -payable.balanceCents : 0,
    };
  });
  const monthsOf = (r: PayableRow) => [
    monthOf(r.payable.dueDate),
    ...r.payments.map((p) => monthOf(p.date) ?? p.referenceMonth),
  ];
  const months = [
    ...new Set(all.flatMap(monthsOf).filter((m): m is string => !!m)),
  ].sort();
  const rows = all.filter(
    (r) =>
      (!f.creditorId || r.payable.creditorId === f.creditorId) &&
      (!f.bucket || r.bucket === f.bucket) &&
      (!f.month || monthsOf(r).includes(f.month)),
  );
  return {
    rows,
    months,
    totals: {
      balanceCents: rows.reduce((a, r) => a + r.payable.balanceCents, 0),
      paidCents: rows.reduce((a, r) => a + r.payable.paidCents, 0),
    },
  };
}
