import type { Locale } from "../i18n/messages";

const two = (n: number) => String(n).padStart(2, "0");

/** Local time HH:mm; other days also show the date (PT DD/MM/YYYY, EN YYYY-MM-DD). */
export function formatSyncTime(
  at: number,
  locale: Locale,
  now: number,
): string {
  const d = new Date(at);
  const time = `${two(d.getHours())}:${two(d.getMinutes())}`;
  const n = new Date(now);
  const sameDay =
    d.getFullYear() === n.getFullYear() &&
    d.getMonth() === n.getMonth() &&
    d.getDate() === n.getDate();
  if (sameDay) return time;
  const date =
    locale === "en"
      ? `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`
      : `${two(d.getDate())}/${two(d.getMonth() + 1)}/${d.getFullYear()}`;
  return `${date} ${time}`;
}
