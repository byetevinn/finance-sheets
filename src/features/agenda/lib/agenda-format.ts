/** Weekday / day-of-month of an ISO date, independent of the viewer's time zone. */
export function weekday(
  date: string,
  locale: string,
  style: "long" | "short" | "narrow" = "long",
): string {
  return new Intl.DateTimeFormat(locale, {
    weekday: style,
    timeZone: "UTC",
  }).format(new Date(`${date}T00:00:00Z`));
}

/** Sunday-first weekday header, matching `calendarCells`. */
export function weekdayHeaders(
  locale: string,
  style: "short" | "narrow" = "short",
): string[] {
  // 2026-11-01 is a Sunday.
  return Array.from({ length: 7 }, (_, i) =>
    weekday(`2026-11-0${i + 1}`, locale, style),
  );
}
