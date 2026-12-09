import type { DueKind } from "../../../shared/lib/due-kind";
import type { Iso } from "../../../shared/lib/snapshot-view";

export type SummaryPeriod =
  | { kind: "thisMonth" }
  | { kind: "month"; month: string }
  | { kind: "next" }
  | { kind: "all" };

/**
 * `monthly`: a monthly commitment by competence (precision "month only"). Its stored date is a
 * technical cut-off used only to find the month; it is never shown as a due day and never late.
 */
export type SummaryDueKind = DueKind | "monthly";

/** One open obligation slice (an active installment or an undetailed debt balance). */
export interface SummaryItem {
  debtId: string;
  description: string | null;
  /** Installment number, shown only when the plan has more than one active installment. */
  number: number | null;
  /** Installment number of the plan row, always kept (the display `number` is hidden for single slices). */
  planNumber?: number | null;
  dueDate: Iso;
  dueKind: SummaryDueKind;
  late: boolean;
  /** Open (still owed) amount in integer centavos; always > 0. */
  amountCents: number;
}

export interface MonthSection {
  month: string;
  items: SummaryItem[];
  subtotalCents: number;
}

export type SummaryWarningKind =
  "unknown" | "unknownState" | "unknownDate" | "divergent" | "unplaced";

/** An obligation isolated from every total: its amount cannot be proven. */
export interface SummaryWarning {
  kind: SummaryWarningKind;
  debtId: string;
}

/** Other open items that are not attributable to the selected period. Optional in the copy. */
export interface OtherPending {
  overdue: SummaryItem[];
  approximate: SummaryItem[];
  /** Monthly commitments of past competence months (not confirmed as overdue). */
  monthly: SummaryItem[];
  undated: SummaryItem[];
}

export type SummaryKind =
  /** Fully proven; copy allowed. */
  | "ok"
  /** The person has no open balance at all (legitimate empty). */
  | "empty"
  /** Open balances exist, but none attributable to this selection. */
  | "emptyPeriod"
  /** Some obligation is unproven but other amounts are proven: partial, copy blocked. */
  | "partial"
  /** Unproven obligations and nothing proven to show: balance indeterminate, copy blocked. */
  | "indeterminate";

export interface DebtSummary {
  personId: string;
  personName: string | null;
  period: SummaryPeriod;
  /** First and last competence month of the period (`end` null = unbounded). */
  start: string;
  end: string | null;
  kind: SummaryKind;
  /** Confirmed-date items of the period, by competence month. */
  months: MonthSection[];
  /** Approximate dates inside the period: estimated, never confirmed. */
  estimated: SummaryItem[];
  /** Monthly flexible commitments inside the period, by competence month (own subtotal each). */
  monthly: MonthSection[];
  /** Pertinent other pending items; empty unless `includeOthers`. */
  others: OtherPending;
  includeOthers: boolean;
  /** True when other pending items exist (shown only if included). */
  othersAvailable: boolean;
  confirmedCents: number;
  estimatedCents: number;
  monthlyCents: number;
  othersCents: number;
  /** confirmed + estimated + included others. Never called "month total" in text. */
  combinedCents: number;
  warnings: SummaryWarning[];
  copyable: boolean;
}
