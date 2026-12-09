import { useLocale, useT } from "../../shared/i18n/locale-context";
import { formatDate } from "../../shared/lib/format-locale";
import { KIND_ICON } from "./AgendaRow";
import {
  calendarCells,
  itemsByDay,
  type AgendaItem,
  type AgendaKind,
} from "./lib/agenda-model";
import { weekdayHeaders } from "./lib/agenda-format";

const MARKERS: AgendaKind[] = [
  "receivable",
  "payable",
  "receipt",
  "payment",
  "event",
];

/** Seven-column month grid. Days with items are buttons; markers are icons (never color alone). */
export function AgendaCalendar({
  month,
  items,
  today,
  selected,
  onSelect,
}: {
  month: string;
  items: readonly AgendaItem[];
  today: string;
  selected: string | null;
  onSelect: (day: string) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const byDay = itemsByDay(items);
  return (
    <div role="group" aria-label={t("agenda.calendar")} className="grid gap-1">
      <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-[var(--color-muted)]">
        {weekdayHeaders(locale, "short").map((w, i) => (
          <span key={i} className="truncate">
            {w}
          </span>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-1">
        {calendarCells(month).map((day, i) => {
          if (!day) return <span key={`pad-${i}`} aria-hidden="true" />;
          const list = byDay.get(day) ?? [];
          const isToday = day === today;
          const isSelected = day === selected;
          const num = Number(day.slice(8));
          const base =
            "relative grid min-h-12 min-w-0 content-start justify-items-center gap-0.5 rounded-lg border p-1 text-sm";
          const ring = isToday
            ? "border-[var(--color-primary)] font-bold"
            : "border-[var(--color-border-subtle)]";
          if (list.length === 0)
            return (
              <span
                key={day}
                className={`${base} ${ring} text-[var(--color-muted)]`}
              >
                {num}
                {isToday && (
                  <span className="sr-only"> ({t("agenda.todayMark")})</span>
                )}
              </span>
            );
          return (
            <button
              key={day}
              type="button"
              aria-pressed={isSelected}
              aria-label={`${formatDate(day, locale, day)}${isToday ? ` (${t("agenda.todayMark")})` : ""}: ${list.length} ${t("agenda.dayItems")}`}
              onClick={() => onSelect(day)}
              className={`fs-control ${base} ${ring} ${isSelected ? "fs-selected" : ""}`}
            >
              <span>{num}</span>
              <span
                className="flex flex-wrap justify-center gap-0.5"
                aria-hidden="true"
              >
                {MARKERS.filter((k) => list.some((x) => x.kind === k)).map(
                  (k) => {
                    const Icon = KIND_ICON[k];
                    return <Icon key={k} size={11} />;
                  },
                )}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
