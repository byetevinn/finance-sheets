import { useMemo, useState } from "react";
import { useT } from "../../shared/i18n/locale-context";
import type { SnapshotView } from "../../shared/lib/snapshot-view";
import { Button } from "../../shared/ui/Button";
import { EmptyState } from "../../shared/ui/EmptyState";
import { SectionHeader } from "../../shared/ui/SectionHeader";
import { useElementWidth } from "../../shared/ui/use-element-width";
import { localToday } from "../receivables/copy/CopySummaryDialog";
import { AgendaBlocks } from "./AgendaBlocks";
import { AgendaCalendar } from "./AgendaCalendar";
import { AgendaDayPanel } from "./AgendaDayPanel";
import { AgendaHeader, type AgendaViewMode } from "./AgendaHeader";
import { AgendaLegend } from "./AgendaLegend";
import { AgendaList } from "./AgendaList";
import { AgendaTotals } from "./AgendaTotals";
import { moduleAvailable } from "../../domain/availability";
import { CutBar } from "../../shared/lists/CutBar";
import { useLocale } from "../../shared/i18n/locale-context";
import { formatDate } from "../../shared/lib/format-locale";
import {
  peekSearchIntent,
  useClearSearchIntent,
} from "../search/search-intent";
import {
  NO_AGENDA_FILTERS,
  buildAgenda,
  itemsByDay,
  shiftMonth,
  type AgendaFilters,
  type AgendaGroupBy,
} from "./lib/agenda-model";
import { cutItems, type AgendaCut } from "./lib/agenda-cut";

/** Content width (not viewport) where the calendar becomes the default and where it splits 70/30. */
const CALENDAR_DEFAULT_PX = 720;
const SPLIT_PX = 960;

/**
 * Independent agenda module. The default view follows the real content width (sidebar included):
 * chronological list when narrow, calendar when wide; the user's explicit choice always wins. In wide
 * content the calendar takes ~70% and the selected day ~30%; below that the day panel goes under it.
 */
export function AgendaView({
  snapshot,
  today = localToday(),
}: {
  snapshot: SnapshotView;
  /** yyyy-mm-dd; injectable for tests. */
  today?: string;
}) {
  const t = useT();
  const locale = useLocale();
  useClearSearchIntent("agenda");
  // Dashboard drill-down: initial removable cut, read once from the in-memory intent (never the URL).
  const [cut, setCut] = useState<AgendaCut | null>(() => {
    const i = peekSearchIntent("agenda");
    if (!i?.window || !moduleAvailable(snapshot, "agenda")) return null;
    const ok = !i.personId || snapshot.people.some((p) => p.id === i.personId);
    return ok
      ? { from: i.window.from, to: i.window.to, personId: i.personId ?? "" }
      : { from: i.window.from, to: i.window.to, personId: "" };
  });
  const [rootRef, width] = useElementWidth<HTMLDivElement>();
  const [chosen, setChosen] = useState<AgendaViewMode | null>(null);
  const view: AgendaViewMode =
    chosen ?? (width >= CALENDAR_DEFAULT_PX ? "calendar" : "list");
  const [month, setMonth] = useState(today.slice(0, 7));
  const [filters, setFilters] = useState<AgendaFilters>(NO_AGENDA_FILTERS);
  const [groupBy, setGroupBy] = useState<AgendaGroupBy>("date");
  const [day, setDay] = useState<string | null>(null);
  const [focusDay, setFocusDay] = useState(today);
  const agenda = useMemo(
    () => buildAgenda(snapshot, month, today, filters),
    [snapshot, month, today, filters],
  );
  const hasFilters = Boolean(filters.type || filters.personId);
  const selectedItems = day ? (itemsByDay(agenda.items).get(day) ?? []) : [];
  const certain = agenda.items.filter((i) => !i.uncertain);
  const uncertain = [...agenda.items, ...agenda.undated].filter(
    (i) => i.uncertain,
  );
  const undatedCertain = agenda.undated.filter((i) => !i.uncertain);
  const empty = agenda.items.length === 0 && agenda.undated.length === 0;
  const goto = (m: string) => {
    setMonth(m);
    setDay(null);
    setFocusDay(m === today.slice(0, 7) ? today : `${m}-01`);
  };
  const onFocusDay = (d: string) => {
    setFocusDay(d);
    if (d.slice(0, 7) !== month) {
      setMonth(d.slice(0, 7));
      setDay(null);
    }
  };
  const cutList = useMemo(
    () => (cut ? cutItems(snapshot, today, cut) : []),
    [snapshot, today, cut],
  );
  const split = view === "calendar" && width >= SPLIT_PX;

  return (
    <div ref={rootRef} className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5">
      <SectionHeader title={t("agenda.title")} />
      {cut && (
        <>
          <CutBar
            chips={[
              `${t("cut.upcoming")}: ${formatDate(cut.from, locale, cut.from)} – ${formatDate(cut.to, locale, cut.to)}`,
              ...(cut.personId
                ? [
                    `${t("cut.person")}: ${snapshot.people.find((p) => p.id === cut.personId)?.name ?? cut.personId}`,
                  ]
                : []),
            ]}
            count={`${cutList.filter((i) => !i.uncertain).length} ${t("cut.count")}`}
            onClear={() => setCut(null)}
          />
          {cutList.length === 0 ? (
            <EmptyState title={t("cut.empty")} />
          ) : (
            <div className="grid min-w-0 gap-6">
              <AgendaList
                items={cutList.filter((i) => !i.uncertain)}
                groupBy="date"
              />
              <AgendaBlocks
                undated={[]}
                uncertain={cutList.filter((i) => i.uncertain)}
              />
            </div>
          )}
        </>
      )}
      {!cut && (
        <>
          <AgendaHeader
            month={month}
            onPrev={() => goto(shiftMonth(month, -1))}
            onNext={() => goto(shiftMonth(month, 1))}
            onToday={() => goto(today.slice(0, 7))}
            view={view}
            onView={setChosen}
            filters={filters}
            onFilters={setFilters}
            groupBy={groupBy}
            onGroupBy={setGroupBy}
            people={snapshot.people}
            showGroup={view === "list"}
          />
          {/* Narrow calendar: the grid is the protagonist, totals follow it. */}
          {!(view === "calendar" && !split && !empty) && (
            <AgendaTotals totals={agenda.totals} />
          )}
          {empty ? (
            <EmptyState
              title={t(hasFilters ? "agenda.emptyFiltered" : "agenda.empty")}
              action={
                hasFilters ? (
                  <Button
                    variant="secondary"
                    onClick={() => setFilters(NO_AGENDA_FILTERS)}
                  >
                    {t("filter.clear")}
                  </Button>
                ) : undefined
              }
            />
          ) : view === "calendar" ? (
            <div className="grid min-w-0 gap-5">
              <div
                className={
                  split
                    ? "grid min-w-0 grid-cols-[minmax(0,7fr)_minmax(0,3fr)] items-start gap-5"
                    : "grid min-w-0 gap-5"
                }
              >
                <div className="grid min-w-0 gap-3">
                  <AgendaCalendar
                    month={month}
                    items={agenda.items}
                    today={today}
                    selected={day}
                    focusDay={focusDay}
                    onFocusDay={onFocusDay}
                    onSelect={setDay}
                    partial={agenda.partial}
                  />
                  <AgendaLegend />
                </div>
                <AgendaDayPanel day={day} items={selectedItems} />
              </div>
              {!split && <AgendaTotals totals={agenda.totals} />}
              <AgendaBlocks undated={undatedCertain} uncertain={uncertain} />
            </div>
          ) : (
            <div className="grid min-w-0 gap-6">
              {certain.length > 0 && (
                <AgendaList items={certain} groupBy={groupBy} />
              )}
              <AgendaBlocks undated={undatedCertain} uncertain={uncertain} />
            </div>
          )}
        </>
      )}
    </div>
  );
}
