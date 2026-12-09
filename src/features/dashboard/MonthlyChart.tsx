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
import type { MonthRow } from "./lib/dashboard-model";

export interface MonthlyChartProps {
  rows: MonthRow[];
  labels: { planned: string; received: string; open: string; title: string };
  formatValue: (cents: number) => string;
  formatTick: (cents: number) => string;
  /** Axis (short) and tooltip (long) month text; the internal YYYY-MM key never reaches the UI. */
  formatMonthTick: (month: string) => string;
  formatMonthLabel: (month: string) => string;
}

export function MonthlyChart({
  rows,
  labels,
  formatValue,
  formatTick,
  formatMonthTick,
  formatMonthLabel,
}: MonthlyChartProps) {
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
              isAnimationActive={false}
            />
            <Bar
              dataKey="received"
              name={labels.received}
              fill="var(--color-income)"
              isAnimationActive={false}
            />
            <Bar
              dataKey="open"
              name={labels.open}
              fill="var(--color-warning)"
              isAnimationActive={false}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
