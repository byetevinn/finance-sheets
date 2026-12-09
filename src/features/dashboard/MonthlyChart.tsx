import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { memo, useEffect, useState } from "react";
import { useLocale, useT } from "../../shared/i18n/locale-context";
import {
  formatCompact,
  formatMonthShort,
} from "../../shared/lib/format-locale";
import { MOTION_MS, prefersReducedMotion } from "../../shared/ui/motion";
import { ChartTooltip } from "./ChartTooltip";
import {
  SERIES,
  type ChartPoint,
  type ChartType,
  type SeriesKey,
} from "./lib/chart-model";

export interface MonthlyChartProps {
  points: ChartPoint[];
  type: ChartType;
  series: readonly SeriesKey[];
  selectedMonth: string | null;
  currentMonth: string;
  onSelectMonth: (month: string) => void;
}

const AXIS = { stroke: "var(--color-muted)", fontSize: 12 } as const;

/**
 * Month series in line (default), bars or area. Labels and formatters come from the locale (never
 * from the amounts hidden state: the parent renders a neutral placeholder instead while values are
 * hidden). Memoized on its inputs so unrelated re-renders do not redraw it; animation only after
 * the first paint and never with reduced motion. Gaps (months without records) stay null: no
 * interpolation, no zero, no accumulation.
 */
export const MonthlyChart = memo(function MonthlyChart(p: MonthlyChartProps) {
  const t = useT();
  const locale = useLocale();
  const [animate, setAnimate] = useState(false);
  useEffect(() => setAnimate(!prefersReducedMotion()), []);
  const active = SERIES.filter((s) => p.series.includes(s.key));
  const hasMonth = (m: string) => p.points.some((x) => x.month === m);
  const common = {
    data: p.points,
    margin: { top: 8, right: 12, bottom: 0, left: 0 },
    onClick: (s: { activeLabel?: string | number } | null) => {
      const m = s?.activeLabel === undefined ? null : String(s.activeLabel);
      const point = m ? p.points.find((x) => x.month === m) : null;
      if (point?.hasData) p.onSelectMonth(point.month);
    },
  };
  const grid = (
    <CartesianGrid stroke="var(--color-border-subtle)" vertical={false} />
  );
  const axes = (
    <>
      <XAxis
        dataKey="month"
        {...AXIS}
        tickMargin={6}
        minTickGap={12}
        interval="preserveStartEnd"
        tickFormatter={(m: string) => formatMonthShort(m, locale, m)}
      />
      <YAxis
        {...AXIS}
        width={56}
        tickFormatter={(v: number) => formatCompact(v / 100, locale)}
      />
      <Tooltip
        content={<ChartTooltip series={p.series} />}
        cursor={
          p.type === "bar"
            ? { fill: "var(--color-border-subtle)", fillOpacity: 0.6 }
            : { stroke: "var(--color-border)", strokeDasharray: "3 3" }
        }
      />
      {hasMonth(p.currentMonth) && (
        <ReferenceLine
          x={p.currentMonth}
          stroke="var(--color-muted)"
          strokeDasharray="2 4"
          aria-label={t("chart.current")}
        />
      )}
      {p.selectedMonth && hasMonth(p.selectedMonth) && (
        <ReferenceLine
          x={p.selectedMonth}
          stroke="var(--color-primary)"
          strokeWidth={2}
          aria-label={t("chart.selected")}
        />
      )}
    </>
  );
  const anim = {
    isAnimationActive: animate,
    animationDuration: MOTION_MS + 40,
  };
  const dash = (kind: string) => (kind === "actual" ? undefined : "6 4");
  return (
    // ResponsiveContainer keeps its last measured pixel width until its async resize callback runs;
    // the container clips and sizes itself by CSS and the chart is absolutely positioned so it never
    // holds the layout open (320px overflow root cause).
    <div
      role="group"
      aria-label={t("dash.chart")}
      className="relative h-64 w-full min-w-0 overflow-hidden"
    >
      <div className="absolute inset-0">
        <ResponsiveContainer width="100%" height="100%">
          {p.type === "bar" ? (
            <BarChart {...common}>
              {grid}
              {axes}
              {active.map((s) => (
                <Bar
                  key={s.key}
                  dataKey={s.key}
                  fill={s.color}
                  fillOpacity={s.kind === "actual" ? 1 : 0.7}
                  {...anim}
                />
              ))}
            </BarChart>
          ) : p.type === "area" ? (
            <AreaChart {...common}>
              {grid}
              {axes}
              {active.map((s) => (
                <Area
                  key={s.key}
                  dataKey={s.key}
                  type="monotone"
                  stroke={s.color}
                  strokeWidth={2}
                  strokeDasharray={dash(s.kind)}
                  fill={s.color}
                  fillOpacity={0.15}
                  connectNulls={false}
                  {...anim}
                />
              ))}
            </AreaChart>
          ) : (
            <LineChart {...common}>
              {grid}
              {axes}
              {active.map((s) => (
                <Line
                  key={s.key}
                  dataKey={s.key}
                  type="linear"
                  stroke={s.color}
                  strokeWidth={2}
                  strokeDasharray={dash(s.kind)}
                  dot={{ r: 3, fill: s.color, strokeWidth: 0 }}
                  activeDot={{ r: 5 }}
                  connectNulls={false}
                  {...anim}
                />
              ))}
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
});
