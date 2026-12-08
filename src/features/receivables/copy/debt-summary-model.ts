import { dueKind, isLate, monthOf } from "../../../shared/lib/due-kind";
import type {
  InstallmentView,
  SnapshotView,
} from "../../../shared/lib/snapshot-view";
import type {
  DebtSummary,
  MonthSection,
  SummaryItem,
  SummaryPeriod,
  SummaryWarning,
} from "./debt-summary-types";

/** Plan states that mean "no longer the active plan" (renegotiated, replaced or cancelled). */
const INACTIVE_STATES = [
  "superseded",
  "substituido",
  "substituida",
  "substituted",
  "replaced",
  "cancelado",
  "cancelada",
  "cancelled",
  "canceled",
  "inativo",
  "inativa",
  "inactive",
];
const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();

export function isActiveInstallment(i: InstallmentView): boolean {
  return ![i.planState, i.status].some((v) => {
    if (!v) return false;
    const n = norm(v);
    return INACTIVE_STATES.some((m) => n.startsWith(m));
  });
}

const sum = (xs: readonly { amountCents: number }[]) =>
  xs.reduce((t, x) => t + x.amountCents, 0);

const nextMonth = (month: string): string => {
  const [y, m] = month.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
};

export interface OpenItems {
  items: SummaryItem[];
  warnings: SummaryWarning[];
}

/**
 * Open slices of a person, per obligation. Uses the active installments' own balances (never the
 * debt's full balance as a monthly figure) and reconciles them with the debt balance. Groups are
 * informational and never summed: only individual debts are read.
 */
export function collectOpenItems(
  s: SnapshotView,
  personId: string,
  today: string,
): OpenItems {
  const items: SummaryItem[] = [];
  const warnings: SummaryWarning[] = [];
  for (const debt of s.debts.filter((d) => d.personId === personId)) {
    const warn = (kind: SummaryWarning["kind"]) =>
      warnings.push({ kind, debtId: debt.id });
    const installments = s.installments
      .filter((i) => i.debtId === debt.id && isActiveInstallment(i))
      .sort(
        (a, b) =>
          (a.version ?? 0) - (b.version ?? 0) ||
          (a.number ?? 0) - (b.number ?? 0),
      );
    if (debt.balanceCents === null) {
      warn("unknown");
      continue;
    }
    const positive = installments.filter(
      (i) => i.balanceCents !== null && i.balanceCents > 0,
    );
    if (installments.some((i) => i.balanceCents === null)) warn("unknown");
    if (debt.balanceCents <= 0) {
      if (positive.length > 0) warn("divergent");
      continue;
    }
    const slices: SummaryItem[] = positive.map((i) => {
      const kind = dueKind(
        i.dueDate,
        i.forecastKind === "flexible"
          ? "flexible"
          : (i.datePrecision ?? i.forecastKind),
      );
      return {
        debtId: debt.id,
        description: debt.description,
        number: positive.length > 1 ? i.number : null,
        dueDate: i.dueDate,
        dueKind: kind,
        late: isLate(kind, i.dueDate, today),
        amountCents: i.balanceCents as number,
      };
    });
    if (installments.length === 0) {
      const { overdueCents: o, undatedCents: u, scheduledCents: p } = debt;
      const parts = [o, u, p];
      const known = parts.every((x) => x !== null);
      if (known && o! + u! + p! === debt.balanceCents && p === 0) {
        const base = {
          debtId: debt.id,
          description: debt.description,
          number: null,
          dueDate: null,
          late: false,
        };
        // Overdue without installment detail has no date: shown as overdue, never as a month.
        if (o! > 0)
          slices.push({
            ...base,
            dueKind: "none",
            late: true,
            amountCents: o!,
          });
        if (u! > 0) slices.push({ ...base, dueKind: "none", amountCents: u! });
      } else warn("unplaced");
    } else if (sum(slices) !== debt.balanceCents) warn("divergent");
    items.push(...slices);
  }
  return { items, warnings };
}

const byDate = (a: SummaryItem, b: SummaryItem) =>
  (a.dueDate ?? "9999").localeCompare(b.dueDate ?? "9999") ||
  (a.number ?? 0) - (b.number ?? 0) ||
  (a.description ?? "").localeCompare(b.description ?? "");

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

export function buildDebtSummary(
  s: SnapshotView,
  personId: string,
  period: SummaryPeriod,
  today: string,
): DebtSummary {
  const { start, end } = periodBounds(period, today);
  const current = today.slice(0, 7);
  const { items, warnings } = collectOpenItems(s, personId, today);
  const overdue: SummaryItem[] = [];
  const approximate: SummaryItem[] = [];
  const undated: SummaryItem[] = [];
  const byMonth = new Map<string, SummaryItem[]>();
  for (const item of items) {
    const m = monthOf(item.dueDate);
    if (item.dueKind === "approximate" && m) {
      // Approximate dates belong to their own month; older ones are still owed, so they stay visible.
      if ((m >= start && (end === null || m <= end)) || m < current)
        approximate.push(item);
    } else if (item.dueKind === "confirmed" && m) {
      if (m >= start && (end === null || m <= end))
        byMonth.set(m, [...(byMonth.get(m) ?? []), item]);
      else if (m < start && item.late) overdue.push(item);
    } else if (item.late && !item.dueDate) overdue.push(item);
    else undated.push(item);
  }
  const months: MonthSection[] = [...byMonth.entries()]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, xs]) => ({
      month,
      items: xs.sort(byDate),
      subtotalCents: sum(xs),
    }));
  const total =
    sum(overdue) +
    months.reduce((t, m) => t + m.subtotalCents, 0) +
    sum(approximate) +
    sum(undated);
  return {
    personId,
    personName: s.people.find((p) => p.id === personId)?.name ?? null,
    overdue: overdue.sort(byDate),
    months,
    approximate: approximate.sort(byDate),
    undated: undated.sort(byDate),
    totalCents: total,
    incomplete: warnings.length > 0,
    warnings,
    isEmpty:
      overdue.length + approximate.length + undated.length === 0 &&
      months.length === 0,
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
