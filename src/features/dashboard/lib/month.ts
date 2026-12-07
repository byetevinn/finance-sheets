import type { Iso, MonthKey } from "../../../shared/lib/snapshot-view";

export const monthOfDate = (date: Iso): MonthKey =>
  date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date.slice(0, 7) : null;

export function formatMonth(month: string, locale: string): string {
  const [y, m] = month.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, {
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, 1)));
}
