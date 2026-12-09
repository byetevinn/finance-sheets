import { useMemo, useState } from "react";
import { useLocale, useT } from "../../shared/i18n/locale-context";
import { usePrivacy } from "../../shared/privacy/privacy-context";
import { CurrencyText } from "../../shared/ui/CurrencyText";
import { ResponsiveTable } from "../../shared/ui/ResponsiveTable";
import { HelpTip } from "../../shared/ui/Tooltip";
import { ChartControls } from "./ChartControls";
import { ChartHidden } from "./ChartHidden";
import { MonthlyChart } from "./MonthlyChart";
import {
  DEFAULT_RANGE,
  DEFAULT_SERIES,
  canGoNext,
  canGoPrev,
  customWindow,
  hasAnyData,
  shiftWindow,
  endForMonth,
  toPoints,
  toggleSeries,
  windowOf,
  type ChartType,
  type RangeKey,
  type SeriesKey,
} from "./lib/chart-model";
import {
  browserPrefStorage,
  loadChartType,
  saveChartType,
} from "./lib/chart-preference";
import type { MonthRow } from "./lib/dashboard-model";
import { formatMonth } from "../../shared/lib/month";

/**
 * Evolution chart + the table that carries the same values. Type is the only persisted choice
 * (non-sensitive); series, period and window are session state. Person and month filters live in the
 * parent, so switching type/series/period never changes them (and vice versa).
 */
export function EvolutionSection({
  months,
  selectedMonth,
  onSelectMonth,
  today,
  initialView = "chart",
}: {
  months: MonthRow[];
  selectedMonth: string | null;
  onSelectMonth: (month: string) => void;
  today: string;
  /** Chart or table mode of the same card (tests). */
  initialView?: "chart" | "table";
}) {
  const t = useT();
  const locale = useLocale();
  const { hidden: valuesHidden } = usePrivacy();
  const [type, setType] = useState<ChartType>(() =>
    loadChartType(browserPrefStorage()),
  );
  const [series, setSeries] = useState<readonly SeriesKey[]>(DEFAULT_SERIES);
  const [range, setRange] = useState<RangeKey>(DEFAULT_RANGE);
  const [end, setEnd] = useState<number | null>(null);
  const points = useMemo(() => toPoints(months), [months]);
  const [custom, setCustom] = useState<{ from: string; to: string } | null>(
    null,
  );
  const win =
    range === "custom"
      ? customWindow(points, custom?.from ?? null, custom?.to ?? null)
      : windowOf(points, range, end);
  const monthOptions = points.map((p) => ({
    value: p.month,
    label: formatMonth(p.month, locale),
  }));
  const applyInterval = (from: string, to: string) =>
    setCustom({ from, to: to < from ? from : to });
  const moveTo = (w: { start: number; end: number }) =>
    setCustom({ from: points[w.start].month, to: points[w.end].month });
  const first = win.slice[0]?.month;
  const last = win.slice[win.slice.length - 1]?.month;
  const money = (cents: number | null) => (
    <CurrencyText cents={cents} locale={locale} />
  );
  // Month name only (the year is composed once below, never repeated).
  const short = (m: string | undefined) =>
    m
      ? new Intl.DateTimeFormat(locale, {
          month: "short",
          timeZone: "UTC",
        }).format(new Date(`${m}-01T00:00:00Z`))
      : "";
  const year = (m: string | undefined) => (m ? m.slice(0, 4) : "");
  // Localized interval; the year is not repeated when both ends share it.
  const windowLabel = !first
    ? "—"
    : first === last
      ? `${short(first)} ${year(first)}`
      : year(first) === year(last)
        ? `${short(first)} – ${short(last)} ${year(last)}`
        : `${short(first)} ${year(first)} – ${short(last)} ${year(last)}`;
  const showToday = !win.slice.some((p) => p.month === today.slice(0, 7));
  const [view, setView] = useState<"chart" | "table">(initialView);
  const step = (delta: number) =>
    range === "custom"
      ? moveTo(shiftWindow(win, delta, points.length))
      : setEnd(Math.max(0, win.end + delta));

  return (
    <section aria-labelledby="dash-chart" className="grid gap-3">
      <div className="flex items-center gap-2">
        <h3 id="dash-chart" className="font-semibold">
          {t("dash.chart")}
        </h3>
        <HelpTip
          label={t("chart.keyboardHelpLabel")}
          text={`${t("dash.chartHint")} ${t("chart.keyboardHelp")}`}
        />
      </div>
      {valuesHidden ? (
        <ChartHidden />
      ) : (
        <>
          <ChartControls
            type={type}
            onType={(ty) => {
              setType(ty);
              saveChartType(browserPrefStorage(), ty);
            }}
            series={series}
            onToggleSeries={(k) => setSeries((s) => toggleSeries(s, k))}
            range={range}
            onRange={(r) => {
              if (r === "custom" && !custom && win.slice.length > 0)
                setCustom({
                  from: win.slice[0].month,
                  to: win.slice[win.slice.length - 1].month,
                });
              // Leaving custom keeps the current window end so the preset is predictable.
              if (r !== "custom") setEnd(r === "all" ? null : win.end);
              setRange(r);
            }}
            canPrev={range !== "all" && canGoPrev(win)}
            canNext={range !== "all" && canGoNext(win, points.length)}
            onPrev={() => step(-1)}
            onNext={() => step(1)}
            onToday={() => {
              if (range === "custom") {
                const i = endForMonth(points, today);
                const to = i === null ? points.length - 1 : i;
                moveTo(
                  shiftWindow(
                    { start: to - (win.end - win.start), end: to },
                    0,
                    points.length,
                  ),
                );
              } else setEnd(endForMonth(points, today));
            }}
            showToday={showToday}
            view={view}
            onView={setView}
            windowLabel={windowLabel}
            monthOptions={monthOptions}
            from={win.slice[0]?.month ?? ""}
            to={win.slice[win.slice.length - 1]?.month ?? ""}
            onFrom={(m) => applyInterval(m, custom?.to ?? m)}
            onTo={(m) => applyInterval(custom?.from ?? m, m)}
          />
          {!hasAnyData(win.slice) && (
            <p
              role="status"
              className="rounded-lg border border-dashed border-[var(--color-border)] p-3 text-sm text-[var(--color-muted)]"
            >
              {t("chart.emptyRange")}
            </p>
          )}
          {view === "chart" && (
            <MonthlyChart
              points={win.slice}
              type={type}
              series={series}
              selectedMonth={selectedMonth}
              currentMonth={today}
              onSelectMonth={onSelectMonth}
            />
          )}
        </>
      )}
      {(valuesHidden || view === "table") && (
        <ResponsiveTable
          caption={t("dash.chart")}
          rows={
            valuesHidden
              ? months
              : months.filter((m) => win.slice.some((p) => p.month === m.month))
          }
          rowKey={(r) => r.month}
          columns={[
            {
              key: "m",
              header: t("dash.col.month"),
              render: (r) => formatMonth(r.month, locale),
            },
            {
              key: "p",
              header: t("dash.planned"),
              align: "end",
              render: (r) => money(r.plannedCents),
            },
            {
              key: "r",
              header: t("dash.received"),
              align: "end",
              render: (r) => money(r.receivedCents),
            },
            {
              key: "o",
              header: t("dash.open"),
              align: "end",
              render: (r) => money(r.openCents),
            },
            {
              key: "x",
              header: t("dash.paidOut"),
              align: "end",
              render: (r) => money(r.paidOutCents),
            },
          ]}
        />
      )}
    </section>
  );
}
