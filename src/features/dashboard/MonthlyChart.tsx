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
}

export function MonthlyChart({
  rows,
  labels,
  formatValue,
  formatTick,
}: MonthlyChartProps) {
  const data = rows.map((r) => ({
    month: r.month,
    planned: r.plannedCents,
    received: r.receivedCents,
    open: r.openCents,
  }));
  return (
    <div role="img" aria-label={labels.title} className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid stroke="var(--color-border-subtle)" vertical={false} />
          <XAxis dataKey="month" stroke="var(--color-muted)" />
          <YAxis
            stroke="var(--color-muted)"
            width={64}
            tickFormatter={(v: number) => formatTick(v)}
          />
          <Tooltip
            formatter={(v) => formatValue(Number(v))}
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
  );
}
