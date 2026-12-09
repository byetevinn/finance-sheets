import { useEffect, useRef, type KeyboardEvent } from "react";
import { useLocale, useT } from "../../shared/i18n/locale-context";
import { formatDate } from "../../shared/lib/format-locale";
import { CurrencyText } from "../../shared/ui/CurrencyText";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle,
  CircleHelp,
  CalendarDays,
} from "../../shared/ui/icons";
import { isNavKey, moveFocus } from "./lib/agenda-dates";
import { weekdayHeaders } from "./lib/agenda-format";
import {
  calendarCells,
  itemsByDay,
  summarizeDay,
  type AgendaItem,
} from "./lib/agenda-model";

/**
 * Seven-column month grid (ARIA grid, roving tabindex). Every day, including empty ones, can be
 * focused and selected. Wide cells (container ≥ 36rem) show up to three summary lines — open balance to
 * receive and to pay separately, then a count of everything else; narrow cells show icon markers with
 * counts. State is text/icon, never color alone. The accessible name carries counts only (no amounts), so
 * nothing hidden leaks through ARIA.
 */
export function AgendaCalendar({
  month,
  items,
  today,
  selected,
  focusDay,
  onFocusDay,
  onSelect,
}: {
  month: string;
  items: readonly AgendaItem[];
  today: string;
  selected: string | null;
  /** Roving-tabindex target (any day of `month`). */
  focusDay: string;
  onFocusDay: (day: string) => void;
  onSelect: (day: string) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const byDay = itemsByDay(items);
  const cells = calendarCells(month);
  const refs = useRef(new Map<string, HTMLElement>());
  const wantFocus = useRef(false);
  useEffect(() => {
    if (wantFocus.current) {
      refs.current.get(focusDay)?.focus();
      wantFocus.current = false;
    }
  }, [focusDay, month]);

  const onKeyDown = (e: KeyboardEvent, day: string) => {
    if (isNavKey(e.key)) {
      e.preventDefault();
      wantFocus.current = true;
      onFocusDay(moveFocus(day, e.key));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      onSelect(day);
    }
  };
  const rows: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7));
  // The roving stop must exist in the month rendered.
  const stop = focusDay.startsWith(month) ? focusDay : `${month}-01`;

  return (
    <div className="@container min-w-0">
      <div
        role="grid"
        aria-label={t("agenda.calendar")}
        aria-describedby="agenda-grid-help"
        className="grid gap-1"
      >
        <p id="agenda-grid-help" className="sr-only">
          {t("agenda.gridHelp")}
        </p>
        <div
          role="row"
          className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-[var(--color-muted)]"
        >
          {weekdayHeaders(locale, "short").map((w, i) => (
            <span key={i} role="columnheader" className="truncate">
              {w}
            </span>
          ))}
        </div>
        {rows.map((row, ri) => (
          <div role="row" key={ri} className="grid grid-cols-7 gap-1">
            {row.map((day, ci) => {
              if (!day)
                return (
                  <span
                    key={`pad-${ri}-${ci}`}
                    role="gridcell"
                    aria-hidden="true"
                  />
                );
              const list = byDay.get(day) ?? [];
              const sum = summarizeDay(list);
              const isToday = day === today;
              const isSel = day === selected;
              const others =
                sum.realized + sum.settled + sum.events + sum.uncertain;
              const name = [
                formatDate(day, locale, day),
                isToday ? t("agenda.todayMark") : "",
                isSel ? t("agenda.selected") : "",
                sum.total === 0
                  ? t("agenda.dayEmpty")
                  : `${sum.total} ${t("agenda.dayItems")}`,
                sum.overdue ? t("status.overdue") : "",
              ]
                .filter(Boolean)
                .join(", ");
              return (
                <div
                  key={day}
                  ref={(el) => {
                    if (el) refs.current.set(day, el);
                    else refs.current.delete(day);
                  }}
                  role="gridcell"
                  tabIndex={day === stop ? 0 : -1}
                  aria-selected={isSel}
                  aria-current={isToday ? "date" : undefined}
                  aria-label={name}
                  onClick={() => {
                    onFocusDay(day);
                    onSelect(day);
                  }}
                  onKeyDown={(e) => onKeyDown(e, day)}
                  className={`fs-control relative grid min-h-12 min-w-0 cursor-pointer content-start gap-0.5 rounded-lg border p-1 text-left text-xs @xl:min-h-24 @xl:p-2 ${
                    isSel ? "fs-selected" : ""
                  } ${isToday ? "border-2 border-[var(--color-primary)]" : ""}`}
                >
                  <span className="flex items-center justify-between gap-1">
                    <span
                      className={`text-sm ${isToday ? "font-bold" : "font-semibold"}`}
                    >
                      {Number(day.slice(8))}
                    </span>
                    {sum.overdue && (
                      <AlertTriangle
                        size={12}
                        aria-hidden="true"
                        className="text-[var(--color-expense)]"
                      />
                    )}
                    {isToday && (
                      <span
                        className="hidden text-[10px] font-semibold uppercase text-[var(--color-primary)] @xl:inline"
                        aria-hidden="true"
                      >
                        {t("agenda.today")}
                      </span>
                    )}
                  </span>
                  {/* wide cells: summary lines */}
                  <span className="hidden gap-0.5 @xl:grid" aria-hidden="true">
                    {sum.receivable.count > 0 && (
                      <span className="flex items-center gap-1 truncate">
                        <ArrowDownLeft size={12} />
                        <CurrencyText
                          cents={sum.receivable.cents}
                          locale={locale}
                        />
                      </span>
                    )}
                    {sum.payable.count > 0 && (
                      <span className="flex items-center gap-1 truncate">
                        <ArrowUpRight size={12} />
                        <CurrencyText
                          cents={sum.payable.cents}
                          locale={locale}
                        />
                      </span>
                    )}
                    {others > 0 && (
                      <span className="text-[var(--color-muted)]">
                        +{others} {t("agenda.moreItems")}
                      </span>
                    )}
                  </span>
                  {/* narrow cells: markers with counts */}
                  <span
                    className="flex flex-wrap gap-x-1 @xl:hidden"
                    aria-hidden="true"
                  >
                    {sum.receivable.count > 0 && (
                      <span className="inline-flex items-center">
                        <ArrowDownLeft size={10} />
                        {sum.receivable.count}
                      </span>
                    )}
                    {sum.payable.count > 0 && (
                      <span className="inline-flex items-center">
                        <ArrowUpRight size={10} />
                        {sum.payable.count}
                      </span>
                    )}
                    {sum.realized + sum.settled > 0 && (
                      <span className="inline-flex items-center">
                        <CheckCircle size={10} />
                        {sum.realized + sum.settled}
                      </span>
                    )}
                    {sum.events > 0 && (
                      <span className="inline-flex items-center">
                        <CalendarDays size={10} />
                        {sum.events}
                      </span>
                    )}
                    {sum.uncertain > 0 && (
                      <span className="inline-flex items-center">
                        <CircleHelp size={10} />
                        {sum.uncertain}
                      </span>
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
