import type { Iso, MonthKey } from "../../../shared/lib/snapshot-view";

export type MonthBasis = "receipt-date" | "installment-due" | "none";

export const monthOfDate = (date: Iso): MonthKey =>
  date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date.slice(0, 7) : null;

/** Receipt competence: effective date first; fallback to the linked reference month; else unknown. */
export function receiptMonth(r: { date: Iso; referenceMonth: MonthKey }): {
  month: MonthKey;
  basis: MonthBasis;
} {
  const byDate = monthOfDate(r.date);
  if (byDate) return { month: byDate, basis: "receipt-date" };
  if (r.referenceMonth)
    return { month: r.referenceMonth, basis: "installment-due" };
  return { month: null, basis: "none" };
}

export function formatMonth(month: string, locale: string): string {
  const [y, m] = month.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, 1)));
}
