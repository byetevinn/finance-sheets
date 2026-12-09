/**
 * Single source of UI formatting for PT-BR and EN (American English). Pure and deterministic:
 * date-only values (YYYY-MM-DD) and month keys (YYYY-MM) are formatted from their calendar parts
 * and never pass through the local timezone, so no date shifts. Only real instants
 * (`formatDateTime`) use a timezone, which is always explicit. Internal keys, ISO inputs and the
 * data contract keep their ISO form; this module only produces display text.
 */
export type FormatLocale = "pt-BR" | "en";

const intlLocale = (locale: string) => (locale === "en" ? "en-US" : "pt-BR");
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_MONTH = /^(\d{4})-(\d{2})$/;

function validDate(y: number, m: number, d: number): boolean {
  const t = new Date(Date.UTC(y, m - 1, d));
  return (
    t.getUTCFullYear() === y &&
    t.getUTCMonth() === m - 1 &&
    t.getUTCDate() === d
  );
}

/** PT-BR DD/MM/YYYY, EN YYYY-MM-DD. Missing or malformed values show `unknown` (never a guess). */
export function formatDate(
  iso: string | null | undefined,
  locale: string,
  unknown = "",
): string {
  const match = iso ? ISO_DATE.exec(iso) : null;
  if (!match || !validDate(+match[1], +match[2], +match[3])) return unknown;
  const [, y, m, d] = match;
  return locale === "en" ? `${y}-${m}-${d}` : `${d}/${m}/${y}`;
}

type MonthStyle = "long" | "short";

function monthText(
  key: string | null | undefined,
  locale: string,
  style: MonthStyle,
  unknown: string,
): string {
  const match = key ? ISO_MONTH.exec(key) : null;
  if (!match || +match[2] < 1 || +match[2] > 12) return unknown;
  const options: Intl.DateTimeFormatOptions =
    style === "long"
      ? { month: "long", year: "numeric" }
      : { month: "short", year: "2-digit" };
  return new Intl.DateTimeFormat(intlLocale(locale), {
    ...options,
    timeZone: "UTC",
  }).format(new Date(Date.UTC(+match[1], +match[2] - 1, 1)));
}

/** "dezembro de 2026" / "December 2026". */
export const formatMonthLong = (
  key: string | null | undefined,
  locale: string,
  unknown = "",
) => monthText(key, locale, "long", unknown);

/** Compact label for axes and narrow columns: "dez. de 26" / "Dec 26". */
export const formatMonthShort = (
  key: string | null | undefined,
  locale: string,
  unknown = "",
) => monthText(key, locale, "short", unknown);

/** Local wall-clock time of a real instant; other days also show the date. Timezone is explicit. */
export function formatDateTime(
  at: number,
  locale: string,
  now: number,
  timeZone: string = Intl.DateTimeFormat().resolvedOptions().timeZone,
): string {
  const parts = (ms: number) => {
    const out: Record<string, string> = {};
    for (const p of new Intl.DateTimeFormat("en-US", {
      timeZone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).formatToParts(new Date(ms)))
      out[p.type] = p.value;
    return out;
  };
  const a = parts(at);
  const b = parts(now);
  const time = `${a.hour}:${a.minute}`;
  if (a.year === b.year && a.month === b.month && a.day === b.day) return time;
  return `${formatDate(`${a.year}-${a.month}-${a.day}`, locale)} ${time}`;
}

/** Plain number with the locale's separators (1.234,5 / 1,234.5). */
export const formatNumber = (value: number, locale: string, digits = 0) =>
  new Intl.NumberFormat(intlLocale(locale), {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(value);

/** Compact axis ticks, e.g. "1,8 mil" / "1.8K". */
export const formatCompact = (value: number, locale: string) =>
  new Intl.NumberFormat(intlLocale(locale), { notation: "compact" }).format(
    value,
  );

/** Ratio (0.25) to percent text ("25%"; PT-BR "25 %" is not used: no space, per Intl default). */
export const formatPercent = (ratio: number, locale: string, digits = 0) =>
  new Intl.NumberFormat(intlLocale(locale), {
    style: "percent",
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(ratio);
