import type { Locale } from "../i18n/messages";
import { formatDate } from "../lib/format-locale";
import { formatMonth } from "../lib/month";

export type SummaryFormat = "plain" | "whatsapp";

/** PT-BR DD/MM/YYYY, EN YYYY-MM-DD. */
export const formatNumericDate = (iso: string, locale: Locale): string =>
  formatDate(iso, locale, iso);

const capitalize = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export function formatMonthTitle(month: string, locale: Locale): string {
  return capitalize(formatMonth(month, locale));
}
