import { CHART_TYPES, DEFAULT_CHART_TYPE, type ChartType } from "./chart-model";
import type { PrefStorage } from "../../../shared/lib/preferences";

/** Only the visual type (non-sensitive) is persisted; series, period and filters are session state. */
export const CHART_TYPE_KEY = "fs.chartType";

export function loadChartType(storage: PrefStorage | null): ChartType {
  try {
    const v = storage?.getItem(CHART_TYPE_KEY);
    return CHART_TYPES.includes(v as ChartType)
      ? (v as ChartType)
      : DEFAULT_CHART_TYPE;
  } catch {
    return DEFAULT_CHART_TYPE;
  }
}

export function saveChartType(
  storage: PrefStorage | null,
  type: ChartType,
): void {
  try {
    storage?.setItem(CHART_TYPE_KEY, type);
  } catch {
    /* blocked storage: lives in memory only */
  }
}

export const browserPrefStorage = (): PrefStorage | null => {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
};
