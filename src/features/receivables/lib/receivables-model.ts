import {
  isUncertain,
  indicatorsKnown,
  moduleCoverage,
  requireModule,
} from "../../../domain/availability";
import { monthOf } from "../../../shared/lib/due-kind";
import {
  inCentsRange,
  parseCents,
  textMatches,
} from "../../../shared/lists/list-model";
import { sumKnown } from "../../../shared/lib/snapshot-view";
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
  /** Local text search over the (privacy-projected) description, person, group and category. */
  query: string;
  category: string;
  /** Advanced: with/without a debt group. */
  grouping: "" | "with" | "none";
  /** Advanced: created from an event settlement or directly. */
  origin: "" | "event" | "direct";
  /** Advanced: balance range typed by the user ("1.234,56"); empty = no bound. */
  min: string;
  max: string;
}

export interface DebtRow {
  debt: DebtView;
  personName: string | null;
  group: DebtGroupView | null;
  installments: InstallmentView[];
  receipts: ReceiptView[];
  agreements: AgreementView[];
  history: HistoryView[];
  /** Expected balance = original + adjustment - received. Divergences are shown, never corrected. */
  expectedBalanceCents: number | null;
  diverges: boolean;
  overpaidCents: number;
  /** Valores calculados dependem de registro isolado: não confiáveis. */
  uncertain: boolean;
}

export interface ReceivablesModel {
  rows: DebtRow[];
  totals: {
    balanceCents: number | null;
    overdueCents: number | null;
    undatedCents: number | null;
    scheduledCents: number | null;
  };
  months: string[];
  /** Cobertura incompleta: a lista traz só registros validados e os totais ficam desconhecidos. */
  partial: boolean;
  /** Obligations before any filter (to tell "nothing registered" from "filter without results"). */
  allCount: number;
  categories: string[];
}

export const NO_FILTERS: ReceivableFilters = {
  personId: "",
  bucket: "",
  month: "",
  query: "",
  category: "",
  grouping: "",
  origin: "",
  min: "",
  max: "",
};

export const hasActiveFilters = (f: ReceivableFilters): boolean =>
  (Object.keys(NO_FILTERS) as (keyof ReceivableFilters)[]).some(
    (k) => f[k] !== NO_FILTERS[k],
  );

export function debtBuckets(d: DebtView): DebtBucket[] {
  const out: DebtBucket[] = [];
  // Unknown (null) amounts never place a debt in a bucket; they stay visible as unknown values.
  if (d.overdueCents !== null && d.overdueCents > 0) out.push("overdue");
  if (d.undatedCents !== null && d.undatedCents > 0) out.push("undated");
  if (d.scheduledCents !== null && d.scheduledCents > 0) out.push("scheduled");
  if (d.balanceCents !== null && d.balanceCents <= 0) out.push("paid");
  return out;
}

export function buildReceivables(
  s: SnapshotView,
  f: ReceivableFilters = NO_FILTERS,
): ReceivablesModel {
  requireModule(s, "receivables");
  const names = new Map(s.people.map((p) => [p.id, p.name]));
  const groups = new Map(s.debtGroups.map((g) => [g.id, g]));
  const all: DebtRow[] = s.debts.map((debt) => {
    const installments = s.installments
      .filter((i) => i.debtId === debt.id)
      .sort(
        (a, b) =>
          (a.version ?? 0) - (b.version ?? 0) ||
          (a.number ?? 0) - (b.number ?? 0),
      );
    const agreements = s.agreements
      .filter((a) => a.obligationId === debt.id)
      .sort((a, b) => (a.version ?? 0) - (b.version ?? 0));
    const expected =
      debt.originalCents === null ||
      debt.adjustmentCents === null ||
      debt.receivedCents === null
        ? null
        : debt.originalCents + debt.adjustmentCents - debt.receivedCents;
    return {
      debt,
      personName: (debt.personId && names.get(debt.personId)) || null,
      group: debt.groupId ? (groups.get(debt.groupId) ?? null) : null,
      installments,
      receipts: s.receipts.filter((r) => r.debtId === debt.id),
      agreements,
      history: s.history.filter((h) => h.debtId === debt.id),
      expectedBalanceCents: expected,
      diverges:
        expected !== null &&
        debt.balanceCents !== null &&
        expected !== debt.balanceCents,
      overpaidCents:
        debt.balanceCents !== null && debt.balanceCents < 0
          ? -debt.balanceCents
          : 0,
      uncertain: isUncertain(s, "debts", debt.id),
    };
  });

  const monthsOf = (r: DebtRow) => [
    ...r.installments.map((i) => monthOf(i.dueDate)),
    ...r.receipts.map((x) => monthOf(x.date) ?? x.referenceMonth),
  ];
  const months = [
    ...new Set(all.flatMap(monthsOf).filter((m): m is string => !!m)),
  ].sort();

  const known = (values: (number | null)[]) =>
    indicatorsKnown(s, "debts") ? sumKnown(values) : null;
  const min = parseCents(f.min);
  const max = parseCents(f.max);
  const rows = all.filter(
    (r) =>
      (!f.personId || r.debt.personId === f.personId) &&
      (!f.bucket || debtBuckets(r.debt).includes(f.bucket)) &&
      (!f.month || monthsOf(r).includes(f.month)) &&
      (!f.category || r.debt.category === f.category) &&
      (!f.grouping || (f.grouping === "with") === !!r.group) &&
      (!f.origin || (f.origin === "event") === !!r.debt.eventSettlementId) &&
      inCentsRange(r.debt.balanceCents, min, max) &&
      textMatches(f.query, [
        r.debt.description,
        r.personName,
        r.group?.name,
        r.debt.category,
      ]),
  );
  const categories = [
    ...new Set(all.map((r) => r.debt.category).filter((c): c is string => !!c)),
  ].sort((a, b) => a.localeCompare(b));

  return {
    rows,
    allCount: all.length,
    categories,
    months,
    partial: moduleCoverage(s, "receivables") !== "available",
    totals: {
      balanceCents: known(rows.map((r) => r.debt.balanceCents)),
      overdueCents: known(rows.map((r) => r.debt.overdueCents)),
      undatedCents: known(rows.map((r) => r.debt.undatedCents)),
      scheduledCents: known(rows.map((r) => r.debt.scheduledCents)),
    },
  };
}
