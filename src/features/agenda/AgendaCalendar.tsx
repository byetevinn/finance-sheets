import type { KnownKinds } from "./lib/agenda-days";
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
  Wallet,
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
  known,
}: {
  month: string;
  items: readonly AgendaItem[];
  today: string;
  selected: string | null;
  /** Roving-tabindex target (any day of `month`). */
  focusDay: string;
  onFocusDay: (day: string) => void;
  onSelect: (day: string) => void;
  /** Cobertura incompleta: totais por dia ficam desconhecidos. */
  known?: KnownKinds;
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
              const sum = summarizeDay(list, known);
              const isToday = day === today;
              const isSel = day === selected;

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
                  className={`fs-control relative grid h-14 min-w-0 cursor-pointer grid-rows-[1.25rem_minmax(0,1fr)] gap-0.5 overflow-hidden rounded-lg border p-1 text-left text-xs @xl:h-[6.5rem] @xl:grid-rows-[1.25rem_1rem_1rem_1rem] @xl:p-1.5 ${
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
                  {/* wide cells: three fixed slots (receive, pay, markers) so every cell has the same layout */}
                  <span
                    className="hidden h-4 items-center gap-1 truncate @xl:flex"
                    aria-hidden="true"
                  >
                    {sum.receivable.count > 0 && (
                      <>
                        <ArrowDownLeft size={12} />
                        <CurrencyText
                          cents={sum.receivable.cents}
                          locale={locale}
                        />
                      </>
                    )}
                  </span>
                  <span
                    className="hidden h-4 items-center gap-1 truncate @xl:flex"
                    aria-hidden="true"
                  >
                    {sum.payable.count > 0 && (
                      <>
                        <ArrowUpRight size={12} />
                        <CurrencyText
                          cents={sum.payable.cents}
                          locale={locale}
                        />
                      </>
                    )}
                  </span>
                  <span
                    className="hidden h-4 items-center gap-1.5 text-[var(--color-muted)] @xl:flex"
                    aria-hidden="true"
                  >
                    {sum.realized > 0 && (
                      <span className="inline-flex items-center gap-0.5">
                        <Wallet size={11} />
                        {sum.realized}
                      </span>
                    )}
                    {sum.settled > 0 && (
                      <span className="inline-flex items-center gap-0.5">
                        <CheckCircle size={11} />
                        {sum.settled}
                      </span>
                    )}
                    {sum.events > 0 && (
                      <span className="inline-flex items-center gap-0.5">
                        <CalendarDays size={11} />
                        {sum.events}
                      </span>
                    )}
                    {sum.uncertain > 0 && (
                      <span className="inline-flex items-center gap-0.5">
                        <CircleHelp size={11} />
                        {sum.uncertain}
                      </span>
                    )}
                  </span>
                  {/* narrow cells: markers with counts */}
                  <span
                    className="flex min-h-0 flex-wrap content-start gap-x-1 overflow-hidden @xl:hidden"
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
                    {sum.realized > 0 && (
                      <span className="inline-flex items-center">
                        <Wallet size={10} />
                        {sum.realized}
                      </span>
                    )}
                    {sum.settled > 0 && (
                      <span className="inline-flex items-center">
                        <CheckCircle size={10} />
                        {sum.settled}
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
