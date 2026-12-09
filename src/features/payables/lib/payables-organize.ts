import {
  compareNullable,
  groupRows,
  type RowGroup,
} from "../../../shared/lists/list-model";
import type { PayableRow } from "./payables-model";

export type PayableSort = "balance" | "due" | "name" | "recent";
export type PayableGroupBy = "" | "creditor" | "status" | "origin";
export const PAYABLE_SORTS: readonly PayableSort[] = [
  "balance",
  "due",
  "name",
  "recent",
];

export function sortPayables(
  rows: readonly PayableRow[],
  by: PayableSort,
): PayableRow[] {
  const cmp = (a: PayableRow, b: PayableRow): number => {
    switch (by) {
      case "balance":
        return compareNullable(
          a.payable.balanceCents,
          b.payable.balanceCents,
          "desc",
        );
      case "due":
        return compareNullable(a.payable.dueDate, b.payable.dueDate, "asc");
      case "name":
        return compareNullable(a.creditorName, b.creditorName, "asc");
      case "recent":
        return compareNullable(a.payable.dueDate, b.payable.dueDate, "desc");
    }
  };
  return [...rows].sort(
    (a, b) => cmp(a, b) || a.payable.id.localeCompare(b.payable.id),
  );
}

export const originKey = (r: PayableRow): "event" | "direct" =>
  r.payable.eventId || r.payable.settlementId ? "event" : "direct";

export function groupPayables(
  rows: readonly PayableRow[],
  by: PayableGroupBy,
): RowGroup<PayableRow>[] {
  if (!by) return [{ key: "", label: null, rows: [...rows] }];
  return groupRows(rows, (r) => {
    if (by === "creditor")
      return { key: r.payable.creditorId ?? "", label: r.creditorName };
    if (by === "origin") return { key: originKey(r), label: null };
    return { key: r.bucket, label: null };
  });
}
