import { dueKind, type DueKind } from "../../../shared/lib/due-kind";
import {
  compareNullable,
  groupRows,
  type RowGroup,
} from "../../../shared/lists/list-model";
import { planStateOf } from "../../../domain/plan-state";
import {
  debtBuckets,
  type DebtBucket,
  type DebtRow,
} from "./receivables-model";

export type ReceivableSort = "balance" | "due" | "name" | "recent";
export type ReceivableGroupBy = "" | "person" | "group" | "status";
export const RECEIVABLE_SORTS: readonly ReceivableSort[] = [
  "balance",
  "due",
  "name",
  "recent",
];

/** Earliest confirmed-or-approximate due date among the debt's open, non-superseded installments. */
export function nextDueInfo(
  row: DebtRow,
): { date: string; kind: DueKind } | null {
  const open = row.installments
    .filter(
      (i) =>
        planStateOf(i) !== "inactive" &&
        i.dueDate &&
        (i.balanceCents === null || i.balanceCents > 0) &&
        dueKind(i.dueDate, i.datePrecision) !== "flexible",
    )
    .sort((a, b) =>
      (a.dueDate as string).localeCompare(b.dueDate as string),
    )[0];
  return open
    ? {
        date: open.dueDate as string,
        kind: dueKind(open.dueDate, open.datePrecision),
      }
    : null;
}

export const nextDue = (row: DebtRow): string | null =>
  nextDueInfo(row)?.date ?? null;

const originOf = (row: DebtRow): string | null => row.debt.originDate;

export function sortReceivables(
  rows: readonly DebtRow[],
  by: ReceivableSort,
): DebtRow[] {
  const cmp = (a: DebtRow, b: DebtRow): number => {
    switch (by) {
      case "balance":
        return compareNullable(
          a.debt.balanceCents,
          b.debt.balanceCents,
          "desc",
        );
      case "due":
        return compareNullable(nextDue(a), nextDue(b), "asc");
      case "name":
        return compareNullable(
          a.personName ?? null,
          b.personName ?? null,
          "asc",
        );
      case "recent":
        return compareNullable(originOf(a), originOf(b), "desc");
    }
  };
  return [...rows].sort(
    (a, b) => cmp(a, b) || a.debt.id.localeCompare(b.debt.id),
  );
}

export const primaryBucket = (row: DebtRow): DebtBucket | "none" => {
  const b = debtBuckets(row.debt);
  return (
    (["overdue", "undated", "scheduled", "paid"] as const).find((k) =>
      b.includes(k),
    ) ?? "none"
  );
};

/** Each debt lands in exactly one group, so group counts/sums never double count. */
export function groupReceivables(
  rows: readonly DebtRow[],
  by: ReceivableGroupBy,
): RowGroup<DebtRow>[] {
  if (!by) return [{ key: "", label: null, rows: [...rows] }];
  return groupRows(rows, (r) => {
    if (by === "person")
      return { key: r.debt.personId ?? "", label: r.personName };
    if (by === "group")
      return { key: r.group?.id ?? "", label: r.group?.name ?? null };
    return { key: primaryBucket(r), label: null };
  });
}
