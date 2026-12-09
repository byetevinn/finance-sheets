import type { MonthRow } from "./dashboard-model";

export type ChartType = "line" | "bar" | "area";
export const CHART_TYPES: readonly ChartType[] = ["line", "bar", "area"];
export const DEFAULT_CHART_TYPE: ChartType = "line";

export type SeriesKey = "planned" | "received" | "open" | "paidOut";
export interface SeriesDef {
  key: SeriesKey;
  field: keyof Pick<
    MonthRow,
    "plannedCents" | "receivedCents" | "openCents" | "paidOutCents"
  >;
  color: string;
  /** Forecast/pending series are drawn dashed in line/area so they are not mistaken for realized values. */
  kind: "forecast" | "pending" | "actual";
}
export const SERIES: readonly SeriesDef[] = [
  {
    key: "planned",
    field: "plannedCents",
    color: "var(--color-primary)",
    kind: "forecast",
  },
  {
    key: "received",
    field: "receivedCents",
    color: "var(--color-income)",
    kind: "actual",
  },
  {
    key: "open",
    field: "openCents",
    color: "var(--color-warning)",
    kind: "pending",
  },
  {
    key: "paidOut",
    field: "paidOutCents",
    color: "var(--color-expense)",
    kind: "actual",
  },
];
export const DEFAULT_SERIES: readonly SeriesKey[] = [
  "planned",
  "received",
  "open",
];

export type RangeKey = "3" | "6" | "12" | "all";
export const RANGES: readonly RangeKey[] = ["3", "6", "12", "all"];
export const DEFAULT_RANGE: RangeKey = "12";

export interface ChartPoint {
  month: string;
  /** False for months with no records at all: every value is unknown (null), never zero. */
  hasData: boolean;
  planned: number | null;
  received: number | null;
  open: number | null;
  paidOut: number | null;
}

export function nextMonth(month: string): string {
  const [y, m] = month.split("-").map(Number);
  return m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
}

/**
 * Continuous monthly axis between the first and last month with records. Months without records
 * become explicit gaps (null, hasData=false): nothing is interpolated and nothing becomes zero.
 */
export function toPoints(rows: readonly MonthRow[]): ChartPoint[] {
  if (rows.length === 0) return [];
  const byMonth = new Map(rows.map((r) => [r.month, r]));
  const sorted = [...byMonth.keys()].sort();
  const last = sorted[sorted.length - 1];
  const points: ChartPoint[] = [];
  for (let m = sorted[0]; m <= last; m = nextMonth(m)) {
    const r = byMonth.get(m);
    points.push({
      month: m,
      hasData: !!r,
      planned: r ? r.plannedCents : null,
      received: r ? r.receivedCents : null,
      open: r ? r.openCents : null,
      paidOut: r ? r.paidOutCents : null,
    });
  }
  return points;
}

/** Keeps at least one series selected. */
export function toggleSeries(
  current: readonly SeriesKey[],
  key: SeriesKey,
): SeriesKey[] {
  const on = current.includes(key);
  if (on && current.length === 1) return [...current];
  const next = on ? current.filter((k) => k !== key) : [...current, key];
  return SERIES.map((s) => s.key).filter((k) => next.includes(k));
}

export const sizeOf = (range: RangeKey, total: number): number =>
  range === "all" ? total : Math.min(Number(range), total);

/** `end` = index (inclusive) of the last month shown; null = latest month. Always clamped. */
export function windowOf(
  points: readonly ChartPoint[],
  range: RangeKey,
  end: number | null,
): { slice: ChartPoint[]; start: number; end: number } {
  const total = points.length;
  if (total === 0) return { slice: [], start: 0, end: -1 };
  const size = sizeOf(range, total);
  const last = Math.min(Math.max(end ?? total - 1, size - 1), total - 1);
  const start = last - size + 1;
  return { slice: points.slice(start, last + 1), start, end: last };
}

/** Window end that keeps the current month near the right edge (used by "today"). */
export function endForMonth(
  points: readonly ChartPoint[],
  month: string,
): number | null {
  const i = points.findIndex((p) => p.month >= month);
  if (i < 0) return null; // current month is after the data: latest
  return i;
}

export const canGoPrev = (w: { start: number }) => w.start > 0;
export const canGoNext = (w: { end: number }, total: number) =>
  w.end < total - 1;
