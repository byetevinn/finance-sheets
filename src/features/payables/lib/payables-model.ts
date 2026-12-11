import {
  indicatorsKnown,
  isUncertain,
  moduleCoverage,
  requireModule,
} from "../../../domain/availability";
import {
  dueKind,
  isLate,
  monthOf,
  type DueKind,
} from "../../../shared/lib/due-kind";
import {
  inCentsRange,
  parseCents,
  textMatches,
} from "../../../shared/lists/list-model";
import { sumKnown } from "../../../shared/lib/snapshot-view";
import type {
  PayableView,
  PaymentView,
  SnapshotView,
} from "../../../shared/lib/snapshot-view";

export type PayableBucket = "late" | "undated" | "open" | "paid" | "unknown";

export interface PayableFilters {
  creditorId: string;
  bucket: PayableBucket | "";
  month: string;
  query: string;
  /** Advanced: created by an event/settlement or directly. */
  origin: "" | "event" | "direct";
  /** Advanced: balance range typed by the user; empty = no bound. */
  min: string;
  max: string;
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
  /** Valores calculados dependem de registro isolado: não confiáveis. */
  uncertain: boolean;
}

export const NO_PAYABLE_FILTERS: PayableFilters = {
  creditorId: "",
  bucket: "",
  month: "",
  query: "",
  origin: "",
  min: "",
  max: "",
};

export const hasActivePayableFilters = (f: PayableFilters): boolean =>
  (Object.keys(NO_PAYABLE_FILTERS) as (keyof PayableFilters)[]).some(
    (k) => f[k] !== NO_PAYABLE_FILTERS[k],
  );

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
    const uncertain = isUncertain(s, "payables", payable.id);
    const bucket: PayableBucket = uncertain
      ? "unknown"
      : bal !== null && bal <= 0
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
      uncertain,
    };
  });
  const monthsOf = (r: PayableRow) => [
    monthOf(r.payable.dueDate),
    ...r.payments.map((p) => monthOf(p.date) ?? p.referenceMonth),
  ];
  const months = [
    ...new Set(all.flatMap(monthsOf).filter((m): m is string => !!m)),
  ].sort();
  const min = parseCents(f.min);
  const max = parseCents(f.max);
  const rows = all.filter(
    (r) =>
      (!f.creditorId || r.payable.creditorId === f.creditorId) &&
      (!f.bucket || r.bucket === f.bucket) &&
      (!f.month || monthsOf(r).includes(f.month)) &&
      (!f.origin ||
        (f.origin === "event") ===
          !!(r.payable.eventId || r.payable.settlementId)) &&
      inCentsRange(r.payable.balanceCents, min, max) &&
      textMatches(f.query, [r.payable.description, r.creditorName]),
  );
  const known = (values: (number | null)[]) =>
    indicatorsKnown(s, "payables") ? sumKnown(values) : null;
  return {
    rows,
    allCount: all.length,
    months,
    partial: moduleCoverage(s, "payables") !== "available",
    totals: {
      balanceCents: known(rows.map((r) => r.payable.balanceCents)),
      paidCents: known(rows.map((r) => r.payable.paidCents)),
    },
  };
}
