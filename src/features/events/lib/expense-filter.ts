import { monthOf } from "../../../shared/lib/due-kind";
import { sumKnown } from "../../../shared/lib/snapshot-view";
import type { EventDetail, ExpenseRow } from "./event-model";

export interface ExpenseFilters {
  category: string;
  payerId: string;
  participantId: string;
  /** yyyy-mm, or "none" for expenses without a date. */
  month: string;
}
export const NO_EXPENSE_FILTERS: ExpenseFilters = {
  category: "",
  payerId: "",
  participantId: "",
  month: "",
};
export const NO_DATE = "none";
/** Category filter value for expenses without a category (never matches a real label). */
export const NO_CATEGORY = "\u0000none";

export const hasExpenseFilters = (f: ExpenseFilters): boolean =>
  Object.values(f).some(Boolean);

export interface ExpenseOptions {
  categories: (string | null)[];
  payers: { id: string; name: string | null }[];
  participants: { id: string; name: string | null }[];
  months: string[];
  hasUndated: boolean;
}

/** Choices only from what the event really has: no category, person or month is invented. */
export function expenseOptions(d: EventDetail): ExpenseOptions {
  const payers = new Map<string, string | null>();
  for (const r of d.expenses)
    if (r.expense.payerId) payers.set(r.expense.payerId, r.payerName);
  const months = [
    ...new Set(
      d.expenses
        .map((r) => monthOf(r.expense.date))
        .filter((m): m is string => !!m),
    ),
  ].sort();
  const people = new Map<string, string | null>();
  for (const r of d.expenses)
    for (const s of r.split) if (s.personId) people.set(s.personId, s.name);
  return {
    categories: [...new Set(d.expenses.map((r) => r.expense.category))],
    payers: [...payers].map(([id, name]) => ({ id, name })),
    participants: [...people].map(([id, name]) => ({ id, name })),
    months,
    hasUndated: d.expenses.some((r) => !monthOf(r.expense.date)),
  };
}

/** Participant filter = registered split only (participation is never inferred). */
export function filterExpenses(
  rows: ExpenseRow[],
  f: ExpenseFilters,
): ExpenseRow[] {
  return rows.filter(
    (r) =>
      (!f.category ||
        (f.category === NO_CATEGORY
          ? r.expense.category === null
          : r.expense.category === f.category)) &&
      (!f.payerId || r.expense.payerId === f.payerId) &&
      (!f.participantId ||
        r.split.some((s) => s.personId === f.participantId)) &&
      (!f.month ||
        (f.month === NO_DATE
          ? !monthOf(r.expense.date)
          : monthOf(r.expense.date) === f.month)),
  );
}

/** Total of the filtered expenses; unknown when the sources are incomplete or any amount is unknown. */
export const filteredTotal = (d: EventDetail, rows: ExpenseRow[]) =>
  d.complete ? sumKnown(rows.map((r) => r.expense.amountCents)) : null;
