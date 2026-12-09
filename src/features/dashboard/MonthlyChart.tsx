import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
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
import { formatCents } from "../../shared/ui/CurrencyText";
import { MOTION_MS, prefersReducedMotion } from "../../shared/ui/motion";
import type { MonthRow } from "./lib/dashboard-model";
import { formatMonth } from "./lib/month";

export interface MonthlyChartProps {
  rows: MonthRow[];
}

/**
 * Month series. Labels and formatters come from the locale (never from the amounts hidden state:
 * the parent renders a neutral placeholder instead while values are hidden). Memoized on `rows`,
 * so a month/filter change that does not alter the series does not re-render the chart; bars
 * animate only when the series changes after the first paint (never on mount, never when
 * reduced motion is requested).
 */
export const MonthlyChart = memo(function MonthlyChart({
  rows,
}: MonthlyChartProps) {
  const t = useT();
  const locale = useLocale();
  const [animate, setAnimate] = useState(false);
  useEffect(() => setAnimate(!prefersReducedMotion()), []);
  const labels = {
    title: t("dash.chart"),
    planned: t("dash.planned"),
    received: t("dash.received"),
    open: t("dash.open"),
  };
  const formatValue = (c: number) =>
    formatCents(c, locale).replace(/\u00a0/g, " ");
  const formatTick = (c: number) => formatCompact(c / 100, locale);
  const formatMonthTick = (m: string) => formatMonthShort(m, locale, m);
  const formatMonthLabel = (m: string) => formatMonth(m, locale);
  const data = rows.map((r) => ({
    month: r.month,
    planned: r.plannedCents,
    received: r.receivedCents,
    open: r.openCents,
  }));
  return (
    // Root cause of the 320px overflow: ResponsiveContainer keeps its last measured pixel width until
    // its async resize callback runs, and an in-flow child of that width held the layout open (and the
    // document scrollable) after the viewport shrank. The container clips and sizes itself by CSS;
    // the chart is absolutely positioned so it never contributes to the container's intrinsic width.
    <div
      role="img"
      aria-label={labels.title}
      className="relative h-64 w-full min-w-0 overflow-hidden"
    >
      <div className="absolute inset-0">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={data}
            margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
          >
            <CartesianGrid
              stroke="var(--color-border-subtle)"
              vertical={false}
            />
            <XAxis
              dataKey="month"
              stroke="var(--color-muted)"
              tickFormatter={(m: string) => formatMonthTick(m)}
            />
            <YAxis
              stroke="var(--color-muted)"
              width={64}
              tickFormatter={(v: number) => formatTick(v)}
            />
            <Tooltip
              formatter={(v) => formatValue(Number(v))}
              labelFormatter={(m) => formatMonthLabel(String(m))}
              cursor={{ fill: "var(--color-border-subtle)", fillOpacity: 0.6 }}
              contentStyle={{
                background: "var(--color-surface)",
                border: "1px solid var(--color-border)",
                borderRadius: 8,
                color: "var(--color-fg)",
              }}
              labelStyle={{ color: "var(--color-fg)", fontWeight: 600 }}
              itemStyle={{ color: "var(--color-fg)" }}
            />
            <Legend
              formatter={(v) => (
                <span style={{ color: "var(--color-fg)" }}>{v}</span>
              )}
            />
            <Bar
              dataKey="planned"
              name={labels.planned}
              fill="var(--color-primary)"
              isAnimationActive={animate}
              animationDuration={MOTION_MS + 40}
            />
            <Bar
              dataKey="received"
              name={labels.received}
              fill="var(--color-income)"
              isAnimationActive={animate}
              animationDuration={MOTION_MS + 40}
            />
            <Bar
              dataKey="open"
              name={labels.open}
              fill="var(--color-warning)"
              isAnimationActive={animate}
              animationDuration={MOTION_MS + 40}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
});
