import { useLocale, useT } from "../i18n/locale-context";
import type { MessageKey } from "../i18n/messages";
import type { DueKind } from "../lib/due-kind";
import { CalendarClock } from "./icons";

const KIND_KEY: Record<DueKind, MessageKey> = {
  confirmed: "due.confirmed",
  approximate: "due.approximate",
  flexible: "due.flexible",
  none: "due.none",
};

export function formatIsoDate(
  date: string | null,
  locale: string,
  unknown: string,
): string {
  if (!date) return unknown;
  const [y, m, d] = date.split("-").map(Number);
  return new Intl.DateTimeFormat(locale, {
    dateStyle: "medium",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(y, m - 1, d)));
}

/** Date plus its reliability; text always states the kind, color is never the only signal. */
export function DueInfo({
  date,
  kind,
  late = false,
}: {
  date: string | null;
  kind: DueKind;
  late?: boolean;
}) {
  const t = useT();
  const locale = useLocale();
  return (
    <span className="inline-flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="inline-flex items-center gap-1">
        <CalendarClock size={14} />
        {date ? formatIsoDate(date, locale, "") : t("date.unknown")}
      </span>
      <span className="text-xs text-[var(--color-muted)]">
        ({t(KIND_KEY[kind])})
      </span>
      {late && (
        <span className="text-xs font-semibold text-[var(--color-expense)]">
          {t("status.overdue")}
        </span>
      )}
    </span>
  );
}
