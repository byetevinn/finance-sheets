import type { DueKind } from "../../../shared/lib/due-kind";
import type { Iso } from "../../../shared/lib/snapshot-view";

export type SummaryPeriod =
  | { kind: "thisMonth" }
  | { kind: "month"; month: string }
  | { kind: "next" }
  | { kind: "all" };

/** One open obligation slice (an active installment or an undetailed debt balance). */
export interface SummaryItem {
  debtId: string;
  description: string | null;
  /** Installment number, shown only when the plan has more than one active installment. */
  number: number | null;
  dueDate: Iso;
  dueKind: DueKind;
  late: boolean;
  /** Open (still owed) amount in integer centavos; always > 0. */
  amountCents: number;
}

export interface MonthSection {
  month: string;
  items: SummaryItem[];
  subtotalCents: number;
}

export type SummaryWarningKind = "unknown" | "divergent" | "unplaced";

export interface SummaryWarning {
  kind: SummaryWarningKind;
  debtId: string;
}

export interface DebtSummary {
  personId: string;
  personName: string | null;
  /** Late confirmed items due before the first month of the period. */
  overdue: SummaryItem[];
  /** Confirmed-date items by competence month; subtotals never include other sections. */
  months: MonthSection[];
  /** Approximate dates: unconfirmed forecasts, kept out of month subtotals. */
  approximate: SummaryItem[];
  undated: SummaryItem[];
  totalCents: number;
  /** True when some amount was unknown, divergent or could not be placed: the total is partial. */
  incomplete: boolean;
  warnings: SummaryWarning[];
  isEmpty: boolean;
}
