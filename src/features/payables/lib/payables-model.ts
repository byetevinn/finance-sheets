import { requireModule } from "../../../domain/availability";
import {
  dueKind,
  isLate,
  monthOf,
  type DueKind,
} from "../../../shared/lib/due-kind";
import { sumKnown } from "../../../shared/lib/snapshot-view";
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
  creditorName: string | null;
  payments: PaymentView[];
  kind: DueKind;
  bucket: PayableBucket;
  expectedBalanceCents: number | null;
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
  requireModule(s, "payables");
  const names = new Map(s.people.map((p) => [p.id, p.name]));
  const all: PayableRow[] = s.payables.map((payable) => {
    const kind = dueKind(payable.dueDate, payable.datePrecision);
    const expected =
      payable.originalCents === null ||
      payable.adjustmentCents === null ||
      payable.paidCents === null
        ? null
        : payable.originalCents + payable.adjustmentCents - payable.paidCents;
    const bal = payable.balanceCents;
    // Unknown balance (null) is never classified as paid; it stays open/unknown.
    const bucket: PayableBucket =
      bal !== null && bal <= 0
        ? "paid"
        : isLate(kind, payable.dueDate, today)
          ? "late"
          : kind === "none"
            ? "undated"
            : "open";
    return {
      payable,
      creditorName:
        (payable.creditorId && names.get(payable.creditorId)) || null,
      payments: s.payments.filter((p) => p.payableId === payable.id),
      kind,
      bucket,
      expectedBalanceCents: expected,
      diverges: expected !== null && bal !== null && expected !== bal,
      overpaidCents: bal !== null && bal < 0 ? -bal : 0,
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
      balanceCents: sumKnown(rows.map((r) => r.payable.balanceCents)),
      paidCents: sumKnown(rows.map((r) => r.payable.paidCents)),
    },
  };
}
