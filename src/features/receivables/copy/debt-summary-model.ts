import { monthOf } from "../../../shared/lib/due-kind";
import type { SnapshotView } from "../../../shared/lib/snapshot-view";
import type {
  DebtSummary,
  MonthSection,
  OtherPending,
  SummaryItem,
  SummaryKind,
  SummaryPeriod,
} from "./debt-summary-types";
import { collectOpenItems } from "./open-items";

export { collectOpenItems } from "./open-items";

const sum = (xs: readonly { amountCents: number }[]) =>
  xs.reduce((t, x) => t + x.amountCents, 0);

const nextMonth = (month: string): string => {
  const [y, m] = month.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
};

const byDate = (a: SummaryItem, b: SummaryItem) =>
  (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999") ||
  (a.number ?? 0) - (b.number ?? 0) ||
  (a.description ?? "").localeCompare(b.description ?? "");

/** Competence window. "all" starts at the current month; older late items are "other pending". */
export function periodBounds(
  period: SummaryPeriod,
  today: string,
): { start: string; end: string | null } {
  const current = today.slice(0, 7);
  switch (period.kind) {
    case "thisMonth":
      return { start: current, end: current };
    case "month":
      return { start: period.month, end: period.month };
    case "next":
      return { start: nextMonth(current), end: null };
    case "all":
      return { start: current, end: null };
  }
}

/**
 * Strict period summary. Each proven slice lands in exactly one place:
 * - months: confirmed dates inside the period (competence);
 * - estimated: approximate dates inside the period (never mixed with confirmed);
 * - others: late items before the period, undated items, and approximate dates older than both the
 *   period and the current month. Optional for restricted periods, always included for "all".
 * A confirmed item of another, not-yet-late competence is outside the selection entirely.
 */
export function buildDebtSummary(
  s: SnapshotView,
  personId: string,
  period: SummaryPeriod,
  today: string,
  includeOthersOption = false,
): DebtSummary {
  const { start, end } = periodBounds(period, today);
  const current = today.slice(0, 7);
  const includeOthers = period.kind === "all" ? true : includeOthersOption;
  const { items, warnings } = collectOpenItems(s, personId, today);
  const inPeriod = (m: string) => m >= start && (end === null || m <= end);
  const estimated: SummaryItem[] = [];
  const others: OtherPending = { overdue: [], approximate: [], undated: [] };
  const byMonth = new Map<string, SummaryItem[]>();
  for (const item of items) {
    const m = monthOf(item.dueDate);
    if (item.dueKind === "approximate" && m) {
      if (inPeriod(m)) estimated.push(item);
      else if (m < start && m < current) others.approximate.push(item);
    } else if (item.dueKind === "confirmed" && m) {
      if (inPeriod(m)) byMonth.set(m, [...(byMonth.get(m) ?? []), item]);
      else if (m < start && item.late) others.overdue.push(item);
    } else if (item.late && !item.dueDate) others.overdue.push(item);
    else others.undated.push(item);
  }
  const months: MonthSection[] = [...byMonth.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, xs]) => ({
      month,
      items: xs.sort(byDate),
      subtotalCents: sum(xs),
    }));
  const otherCount =
    others.overdue.length + others.approximate.length + others.undated.length;
  const shownOthers: OtherPending = includeOthers
    ? {
        overdue: others.overdue.sort(byDate),
        approximate: others.approximate.sort(byDate),
        undated: others.undated.sort(byDate),
      }
    : { overdue: [], approximate: [], undated: [] };
  const confirmedCents = months.reduce((t, m) => t + m.subtotalCents, 0);
  const estimatedCents = sum(estimated);
  const othersCents =
    sum(shownOthers.overdue) +
    sum(shownOthers.approximate) +
    sum(shownOthers.undated);
  const shown =
    months.length + estimated.length + (includeOthers ? otherCount : 0);
  const kind: SummaryKind =
    warnings.length > 0
      ? shown > 0
        ? "partial"
        : "indeterminate"
      : shown > 0
        ? "ok"
        : items.length > 0
          ? "emptyPeriod"
          : "empty";
  return {
    personId,
    personName: s.people.find((p) => p.id === personId)?.name ?? null,
    period,
    start,
    end,
    kind,
    months,
    estimated: estimated.sort(byDate),
    others: shownOthers,
    includeOthers,
    othersAvailable: otherCount > 0,
    confirmedCents,
    estimatedCents,
    othersCents,
    combinedCents: confirmedCents + estimatedCents + othersCents,
    warnings,
    copyable: kind === "ok",
  };
}

/** Months offered in the specific-month picker: current month plus every dated open slice. */
export function summaryMonths(
  s: SnapshotView,
  personId: string,
  today: string,
): string[] {
  const set = new Set([today.slice(0, 7)]);
  for (const i of collectOpenItems(s, personId, today).items) {
    const m = monthOf(i.dueDate);
    if (m && i.dueKind !== "none" && i.dueKind !== "flexible") set.add(m);
  }
  return [...set].sort();
}
