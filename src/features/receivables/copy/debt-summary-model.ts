import { monthOf } from "../../../shared/lib/due-kind";
import type { SnapshotView } from "../../../shared/lib/snapshot-view";
import type {
  DebtSummary,
  MonthSection,
  OtherPending,
  SummaryItem,
  SummaryKind,
  SummaryPeriod,
  SummaryWarning,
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
 * - others: late items outside the period, undated items, and approximate dates outside the period
 *   that are older than the current month. Optional for restricted periods, always included for "all".
 * A confirmed item of another, not-yet-late competence is outside the selection entirely.
 */
export function buildDebtSummary(
  s: SnapshotView,
  personId: string,
  period: SummaryPeriod,
  today: string,
  includeOthersOption = false,
): DebtSummary {
  const { items, warnings } = collectOpenItems(s, personId, today);
  return summarizeItems(
    { items, warnings },
    {
      personId,
      personName: s.people.find((p) => p.id === personId)?.name ?? null,
    },
    period,
    today,
    includeOthersOption,
  );
}

/**
 * Places already-proven open slices into the period sections. Direction-agnostic: the bilateral
 * summary feeds payables through the same placement so both directions share one cut.
 */
export function summarizeItems(
  { items, warnings }: { items: SummaryItem[]; warnings: SummaryWarning[] },
  who: { personId: string; personName: string | null },
  period: SummaryPeriod,
  today: string,
  includeOthersOption = false,
): DebtSummary {
  const { start, end } = periodBounds(period, today);
  const current = today.slice(0, 7);
  const includeOthers = period.kind === "all" ? true : includeOthersOption;
  const inPeriod = (m: string) => m >= start && (end === null || m <= end);
  const estimated: SummaryItem[] = [];
  const others: OtherPending = {
    overdue: [],
    approximate: [],
    monthly: [],
    undated: [],
  };
  const byMonth = new Map<string, SummaryItem[]>();
  const byMonthly = new Map<string, SummaryItem[]>();
  for (const item of items) {
    const m = monthOf(item.dueDate);
    if (item.dueKind === "approximate" && m) {
      if (inPeriod(m)) estimated.push(item);
      else if (m < current) others.approximate.push(item);
    } else if (item.dueKind === "monthly" && m) {
      if (inPeriod(m)) byMonthly.set(m, [...(byMonthly.get(m) ?? []), item]);
      else if (m < current) others.monthly.push(item);
    } else if (item.dueKind === "confirmed" && m) {
      if (inPeriod(m)) byMonth.set(m, [...(byMonth.get(m) ?? []), item]);
      else if (item.late) others.overdue.push(item);
    } else if (item.late && !item.dueDate) others.overdue.push(item);
    else others.undated.push(item);
  }
  const sections = (map: Map<string, SummaryItem[]>): MonthSection[] =>
    [...map.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, xs]) => ({
        month,
        items: xs.sort(byDate),
        subtotalCents: sum(xs),
      }));
  const months = sections(byMonth);
  const monthly = sections(byMonthly);
  const otherCount =
    others.overdue.length +
    others.approximate.length +
    others.monthly.length +
    others.undated.length;
  const shownOthers: OtherPending = includeOthers
    ? {
        overdue: others.overdue.sort(byDate),
        approximate: others.approximate.sort(byDate),
        monthly: others.monthly.sort(byDate),
        undated: others.undated.sort(byDate),
      }
    : { overdue: [], approximate: [], monthly: [], undated: [] };
  const confirmedCents = months.reduce((t, m) => t + m.subtotalCents, 0);
  const estimatedCents = sum(estimated);
  const monthlyCents = monthly.reduce((t, m) => t + m.subtotalCents, 0);
  const othersCents =
    sum(shownOthers.overdue) +
    sum(shownOthers.approximate) +
    sum(shownOthers.monthly) +
    sum(shownOthers.undated);
  const shown =
    months.length +
    monthly.length +
    estimated.length +
    (includeOthers ? otherCount : 0);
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
    personId: who.personId,
    personName: who.personName,
    period,
    start,
    end,
    kind,
    months,
    estimated: estimated.sort(byDate),
    monthly,
    others: shownOthers,
    includeOthers,
    othersAvailable: otherCount > 0,
    confirmedCents,
    estimatedCents,
    monthlyCents,
    othersCents,
    combinedCents: confirmedCents + estimatedCents + monthlyCents + othersCents,
    warnings,
    copyable: kind === "ok",
  };
}

/** Dated months of proven open slices (no month for undated or flexible ones), unsorted. */
export function itemMonths(items: readonly SummaryItem[]): string[] {
  const out: string[] = [];
  for (const i of items) {
    const m = monthOf(i.dueDate);
    if (m && i.dueKind !== "none" && i.dueKind !== "flexible") out.push(m);
  }
  return out;
}

/** Months offered in the specific-month picker: current month plus every dated open slice. */
export function summaryMonths(
  s: SnapshotView,
  personId: string,
  today: string,
): string[] {
  return [
    ...new Set([
      today.slice(0, 7),
      ...itemMonths(collectOpenItems(s, personId, today).items),
    ]),
  ].sort();
}
