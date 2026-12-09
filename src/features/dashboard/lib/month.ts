import { formatMonthLong } from "../../../shared/lib/format-locale";
import type { Iso, MonthKey } from "../../../shared/lib/snapshot-view";

export const monthOfDate = (date: Iso): MonthKey =>
  date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date.slice(0, 7) : null;

/** Kept for existing call sites; the formatting itself lives in shared/lib/format-locale. */
export const formatMonth = (month: string, locale: string): string =>
  formatMonthLong(month, locale);
