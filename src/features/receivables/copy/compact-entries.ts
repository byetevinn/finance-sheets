import type { SummaryItem, DebtSummary } from "./debt-summary-types";
import type { MessageKey } from "../../../shared/i18n/messages";

/** Grouping helpers of the compact generator: nature of each entry, installment runs, per-debt grouping. */

export type Nature =
  "overdue" | "confirmed" | "estimated" | "monthly" | "undated";
export const ORDER: Nature[] = [
  "overdue",
  "confirmed",
  "estimated",
  "monthly",
  "undated",
];
export const HEADING: Record<Nature, MessageKey> = {
  overdue: "copy.out.overdue",
  confirmed: "copy.out.h.confirmed",
  estimated: "copy.out.estimated",
  monthly: "copy.out.monthly",
  undated: "copy.out.undated",
};
export const TAG: Record<Nature, MessageKey> = {
  overdue: "copy.out.c.overdue",
  confirmed: "copy.out.c.confirmed",
  estimated: "copy.out.c.estimated",
  monthly: "copy.out.c.monthly",
  undated: "copy.out.c.undated",
};

export interface Entry {
  item: SummaryItem;
  nature: Nature;
  month: string | null;
}

export const sum = (xs: readonly { amountCents: number }[]) =>
  xs.reduce((a, x) => a + x.amountCents, 0);

export function entriesOf(s: DebtSummary): Entry[] {
  const out: Entry[] = [];
  const add = (items: SummaryItem[], nature: Nature, month: string | null) =>
    items.forEach((item) => out.push({ item, nature, month }));
  add(s.others.overdue, "overdue", null);
  for (const m of s.months) add(m.items, "confirmed", m.month);
  add([...s.estimated, ...s.others.approximate], "estimated", null);
  for (const m of s.monthly) add(m.items, "monthly", m.month);
  add(s.others.monthly, "monthly", null);
  add(s.others.undated, "undated", null);
  return out;
}

/** Consecutive installments with the same amount and nature are one run; different amounts never merge. */
export const runs = (list: Entry[]): Entry[][] => {
  const sorted = [...list].sort(
    (x, y) =>
      (x.item.planNumber ?? 0) - (y.item.planNumber ?? 0) ||
      (x.item.dueDate ?? "9999").localeCompare(y.item.dueDate ?? "9999"),
  );
  const out: Entry[][] = [];
  for (const e of sorted) {
    const last = out[out.length - 1]?.at(-1);
    const run = out[out.length - 1];
    if (
      last &&
      run &&
      last.nature === e.nature &&
      last.item.amountCents === e.item.amountCents &&
      last.item.dueKind === e.item.dueKind &&
      last.item.planNumber != null &&
      e.item.planNumber === last.item.planNumber + 1
    )
      run.push(e);
    else out.push([e]);
  }
  return out;
};

export const byDebt = (list: Entry[]): Entry[][] => {
  const map = new Map<string, Entry[]>();
  for (const e of list)
    map.set(e.item.debtId, [...(map.get(e.item.debtId) ?? []), e]);
  return [...map.values()].sort((a, b) =>
    (a[0].item.description ?? "").localeCompare(b[0].item.description ?? ""),
  );
};
