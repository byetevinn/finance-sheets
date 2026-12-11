import { useMemo, useState } from "react";
import { useLocale, useT } from "../../shared/i18n/locale-context";
import type { SnapshotView } from "../../shared/lib/snapshot-view";
import { SelectField } from "../../shared/ui/SelectField";
import { SectionHeader } from "../../shared/ui/SectionHeader";
import { localToday } from "../receivables/copy/CopySummaryDialog";
import type { SearchTarget } from "../search/search-index";
import { AttentionCenter } from "./AttentionCenter";
import { BalancesSection } from "./BalancesSection";
import { ErrorBoundary } from "../../shared/ui/ErrorBoundary";
import { DiagnosticsPanel } from "./DiagnosticsPanel";
import { PeopleSection, ProvisionalSection } from "./DashboardSections";
import { EvolutionSection } from "./EvolutionSection";
import { MonthResult } from "./MonthResult";
import { UpcomingSection } from "./UpcomingSection";
import { moduleAvailable } from "../../domain/availability";
import { buildAttention, upcomingItems, upcomingWindow } from "./lib/attention";
import { buildDashboard, defaultMonth } from "./lib/dashboard-model";
import { formatMonth } from "../../shared/lib/month";

export function DashboardView({
  snapshot,
  today,
  todayDate,
  onDrill,
}: {
  snapshot: SnapshotView;
  /** Current month (yyyy-mm) or full date; injectable for tests. */
  today?: string;
  /** Current date (yyyy-mm-dd) for attention/upcoming; defaults to `today` (day 1 when only a month). */
  todayDate?: string;
  /** Real drill-down to a list/agenda; without it the indicators stay static (no fake links). */
  onDrill?: (target: SearchTarget) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const [personId, setPersonId] = useState<string>("");
  const [chosenMonth, setChosenMonth] = useState<string | null>(null);
  const model = useMemo(
    () => buildDashboard(snapshot, personId || null),
    [snapshot, personId],
  );
  const { totals, months, people, provisional } = model;
  // Real path (no injection): the complete local date, so the 7-day window starts on the actual day.
  // An explicit month-only `today` (tests) keeps its day-1 reference.
  const date =
    todayDate ??
    (today === undefined
      ? localToday()
      : today.length === 10
        ? today
        : `${today}-01`);
  const currentMonth = (today ?? date).slice(0, 7);
  const month =
    months.find((m) => m.month === chosenMonth) ??
    defaultMonth(months, currentMonth);
  const attention = useMemo(
    () => buildAttention(snapshot, date, personId || null),
    [snapshot, date, personId],
  );
  const agendaOk = moduleAvailable(snapshot, "agenda");
  const upcoming = useMemo(
    () => (agendaOk ? upcomingItems(snapshot, date, 7, personId) : []),
    [snapshot, date, personId, agendaOk],
  );

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8">
      <SectionHeader
        title={t("nav.dashboard")}
        actions={
          <div className="flex flex-wrap gap-3">
            <SelectField
              label={t("dash.person")}
              allLabel={t("dash.allPeople")}
              value={personId}
              onChange={setPersonId}
              options={snapshot.people.map((p) => ({
                value: p.id,
                label: p.name ?? p.id,
              }))}
            />
            <SelectField
              label={t("dash.month")}
              value={month?.month ?? ""}
              disabled={months.length === 0}
              onChange={setChosenMonth}
              options={months.map((m) => ({
                value: m.month,
                label: formatMonth(m.month, locale),
              }))}
            />
          </div>
        }
      />

      <DiagnosticsPanel diagnostics={snapshot.diagnostics} />

      <ErrorBoundary resetKey={snapshot}>
        <BalancesSection
          totals={totals}
          personId={personId}
          onDrill={onDrill}
        />
      </ErrorBoundary>

      <ErrorBoundary resetKey={snapshot}>
        <AttentionCenter items={attention} onDrill={onDrill} />
      </ErrorBoundary>

      <ErrorBoundary resetKey={snapshot}>
        <MonthResult month={month} totals={totals} />
      </ErrorBoundary>

      {months.length > 0 && (
        <ErrorBoundary resetKey={snapshot}>
          <EvolutionSection
            months={months}
            selectedMonth={month?.month ?? null}
            onSelectMonth={setChosenMonth}
            today={currentMonth}
          />
        </ErrorBoundary>
      )}

      {agendaOk && (
        <ErrorBoundary resetKey={snapshot}>
          <UpcomingSection
            items={upcoming}
            agendaTarget={{
              section: "agenda",
              personId: personId || undefined,
              window: upcomingWindow(date),
            }}
            onDrill={onDrill}
          />
        </ErrorBoundary>
      )}

      <ErrorBoundary resetKey={snapshot}>
        <PeopleSection people={people} onDrill={onDrill} />
      </ErrorBoundary>

      <ErrorBoundary resetKey={snapshot}>
        <ProvisionalSection provisional={provisional} onDrill={onDrill} />
      </ErrorBoundary>
    </div>
  );
}
