import { useMemo, useState } from "react";
import { useLocale, useT } from "../../shared/i18n/locale-context";
import type { SnapshotView } from "../../shared/lib/snapshot-view";
import { Button } from "../../shared/ui/Button";
import { CurrencyText } from "../../shared/ui/CurrencyText";
import { EmptyState } from "../../shared/ui/EmptyState";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
} from "../../shared/ui/icons";
import { MetricCard } from "../../shared/ui/MetricCard";
import { SectionHeader } from "../../shared/ui/SectionHeader";
import { SelectField } from "../../shared/ui/SelectField";
import { HelpTip } from "../../shared/ui/Tooltip";
import { useMediaQuery } from "../../shared/ui/use-media-query";
import { formatMonth } from "../dashboard/lib/month";
import { AgendaCalendar } from "./AgendaCalendar";
import { AgendaList } from "./AgendaList";
import { AgendaRow } from "./AgendaRow";
import {
  NO_AGENDA_FILTERS,
  buildAgenda,
  itemsByDay,
  shiftMonth,
  type AgendaFilters,
  type AgendaGroupBy,
  type AgendaType,
} from "./lib/agenda-model";

type View = "agenda" | "calendar";
const btn =
  "fs-control inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-md)] border px-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50";

/**
 * Independent agenda module. Agenda (chronological) is the default on small screens; from 1024px the
 * calendar and the agenda sit side by side. Both render the same filtered `items` of the month.
 */
export function AgendaView({
  snapshot,
  today = new Date().toISOString().slice(0, 10),
}: {
  snapshot: SnapshotView;
  /** yyyy-mm-dd; injectable for tests. */
  today?: string;
}) {
  const t = useT();
  const locale = useLocale();
  const wide = useMediaQuery("(min-width: 1024px)");
  const [view, setView] = useState<View>("agenda");
  const [month, setMonth] = useState(today.slice(0, 7));
  const [filters, setFilters] = useState<AgendaFilters>(NO_AGENDA_FILTERS);
  const [groupBy, setGroupBy] = useState<AgendaGroupBy>("date");
  const [day, setDay] = useState<string | null>(null);
  const agenda = useMemo(
    () => buildAgenda(snapshot, month, today, filters),
    [snapshot, month, today, filters],
  );
  const money = (c: number | null) => (
    <CurrencyText cents={c} locale={locale} />
  );
  const hasFilters = Boolean(filters.type || filters.personId);
  const selectedItems = day ? (itemsByDay(agenda.items).get(day) ?? []) : [];
  const goto = (m: string) => {
    setMonth(m);
    setDay(null);
  };
  const showCalendar = wide || view === "calendar";
  const showAgenda = wide || view === "agenda";
  const empty = agenda.items.length === 0 && agenda.undated.length === 0;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <SectionHeader title={t("agenda.title")} />
      <div className="flex flex-wrap items-end gap-3">
        <SelectField
          label={t("agenda.person")}
          allLabel={t("dash.allPeople")}
          value={filters.personId}
          onChange={(personId) => setFilters((f) => ({ ...f, personId }))}
          options={snapshot.people.map((p) => ({
            value: p.id,
            label: p.name ?? p.id,
          }))}
        />
        <SelectField
          label={t("agenda.type")}
          allLabel={t("agenda.type.all")}
          value={filters.type}
          onChange={(type) =>
            setFilters((f) => ({ ...f, type: type as AgendaType }))
          }
          options={(["receive", "pay", "event"] as const).map((v) => ({
            value: v,
            label: t(`agenda.type.${v}`),
          }))}
        />
        <SelectField
          label={t("agenda.groupBy")}
          value={groupBy}
          onChange={(v) => setGroupBy(v as AgendaGroupBy)}
          options={(["date", "person", "status"] as const).map((v) => ({
            value: v,
            label: t(`agenda.group.${v}`),
          }))}
        />
        {hasFilters && (
          <Button variant="ghost" onClick={() => setFilters(NO_AGENDA_FILTERS)}>
            {t("filter.clear")}
          </Button>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-label={t("agenda.prev")}
          onClick={() => goto(shiftMonth(month, -1))}
          className={`${btn} w-11 px-0`}
        >
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={t("agenda.next")}
          onClick={() => goto(shiftMonth(month, 1))}
          className={`${btn} w-11 px-0`}
        >
          <ChevronRight size={18} aria-hidden="true" />
        </button>
        <button
          type="button"
          onClick={() => goto(today.slice(0, 7))}
          className={btn}
        >
          {t("agenda.today")}
        </button>
        <h3 className="px-2 font-semibold" aria-live="polite">
          {formatMonth(month, locale)}
        </h3>
        {!wide && (
          <div
            role="radiogroup"
            aria-label={t("agenda.view")}
            className="ml-auto flex gap-1"
          >
            {(["agenda", "calendar"] as const).map((v) => (
              <button
                key={v}
                type="button"
                role="radio"
                aria-checked={view === v}
                onClick={() => setView(v)}
                className={`${btn} ${view === v ? "fs-selected" : ""}`}
              >
                {t(`agenda.view.${v}`)}
              </button>
            ))}
          </div>
        )}
      </div>

      <section className="grid gap-3" aria-label={t("agenda.totalsHelpLabel")}>
        <div className="flex items-center gap-2">
          <h3 className="font-semibold">{t("agenda.totals")}</h3>
          <HelpTip
            label={t("agenda.totalsHelpLabel")}
            text={t("agenda.totalsHelp")}
          />
        </div>
        <div className="metric-grid">
          <MetricCard
            icon={ArrowDownLeft}
            tone="income"
            label={t("agenda.totals.receivable")}
            value={money(agenda.totals.receivableCents)}
          />
          <MetricCard
            icon={ArrowUpRight}
            tone="expense"
            label={t("agenda.totals.payable")}
            value={money(agenda.totals.payableCents)}
          />
          <MetricCard
            icon={CheckCircle}
            label={t("agenda.totals.received")}
            value={money(agenda.totals.receivedCents)}
          />
          <MetricCard
            icon={CheckCircle}
            label={t("agenda.totals.paid")}
            value={money(agenda.totals.paidCents)}
          />
        </div>
      </section>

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
      ) : (
        <div
          className={wide ? "grid grid-cols-2 items-start gap-6" : "grid gap-6"}
        >
          {showCalendar && (
            <div className="grid gap-4">
              <AgendaCalendar
                month={month}
                items={agenda.items}
                today={today}
                selected={day}
                onSelect={setDay}
              />
              <section
                aria-label={t("agenda.dayDetails")}
                className="grid gap-2"
              >
                {day ? (
                  <ul className="grid gap-2">
                    {selectedItems.map((i) => (
                      <AgendaRow key={i.id} item={i} showDay={false} />
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-[var(--color-muted)]">
                    {t("agenda.selectDay")}
                  </p>
                )}
              </section>
            </div>
          )}
          {showAgenda && (
            <div className="grid gap-6">
              {agenda.items.length > 0 && (
                <AgendaList items={agenda.items} groupBy={groupBy} />
              )}
              {agenda.undated.length > 0 && (
                <section
                  aria-labelledby="agenda-undated"
                  className="grid gap-2"
                >
                  <h4
                    id="agenda-undated"
                    className="text-sm font-semibold text-[var(--color-muted)]"
                  >
                    {t("agenda.undated")}
                  </h4>
                  <p className="text-xs text-[var(--color-muted)]">
                    {t("agenda.undatedNote")}
                  </p>
                  <ul className="grid gap-2">
                    {agenda.undated.map((i) => (
                      <AgendaRow key={i.id} item={i} showDay={false} />
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
