import type { ComponentType } from "react";
import { useT } from "../../shared/i18n/locale-context";
import { ChartPeriodMenu } from "./ChartPeriodMenu";
import type { MessageKey } from "../../shared/i18n/messages";
import {
  Check,
  ChartArea,
  ChartColumn,
  ChartLine,
  ChevronLeft,
  ChevronRight,
  type IconProps,
} from "../../shared/ui/icons";
import {
  CHART_TYPES,
  SERIES,
  type ChartType,
  type RangeKey,
  type SeriesKey,
} from "./lib/chart-model";

const TYPE_ICON: Record<ChartType, ComponentType<IconProps>> = {
  line: ChartLine,
  bar: ChartColumn,
  area: ChartArea,
};
const SERIES_LABEL: Record<SeriesKey, MessageKey> = {
  planned: "dash.planned",
  received: "dash.received",
  open: "dash.open",
  paidOut: "dash.paidOut",
};

const btn =
  "fs-control inline-flex min-h-11 items-center justify-center gap-2 rounded-[var(--radius-md)] border px-3 text-sm font-semibold disabled:cursor-not-allowed disabled:opacity-50";

export interface ChartControlsProps {
  type: ChartType;
  onType: (t: ChartType) => void;
  series: readonly SeriesKey[];
  onToggleSeries: (k: SeriesKey) => void;
  range: RangeKey;
  onRange: (r: RangeKey) => void;
  canPrev: boolean;
  canNext: boolean;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  /** "Today" only matters when the current month is outside the window. */
  showToday: boolean;
  view: "chart" | "table";
  onView: (v: "chart" | "table") => void;
  /** Localized description of the period shown, e.g. "jan. 2026 – dez. 2026". */
  windowLabel: string;
  /** Monthly axis options for the custom interval. */
  monthOptions: { value: string; label: string }[];
  from: string;
  to: string;
  onFrom: (m: string) => void;
  onTo: (m: string) => void;
}

/**
 * One compact row: type (icons), single period menu, arrows + localized window, contextual "Today",
 * chart/table mode; then the clickable legend. Every state is text/aria, never color alone.
 */
export function ChartControls(p: ChartControlsProps) {
  const t = useT();
  const sq = `${btn} w-11 px-0`;
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap items-center gap-2">
        <div
          role="radiogroup"
          aria-label={t("chart.type")}
          className="flex gap-1"
        >
          {CHART_TYPES.map((ty) => {
            const Icon = TYPE_ICON[ty];
            const on = p.type === ty;
            return (
              <button
                key={ty}
                type="button"
                role="radio"
                aria-checked={on}
                aria-label={t(`chart.type.${ty}`)}
                title={t(`chart.type.${ty}`)}
                onClick={() => p.onType(ty)}
                className={`${sq} ${on ? "fs-selected" : ""}`}
              >
                <Icon size={16} aria-hidden="true" />
              </button>
            );
          })}
        </div>
        <ChartPeriodMenu
          range={p.range}
          onRange={p.onRange}
          monthOptions={p.monthOptions}
          from={p.from}
          to={p.to}
          onFrom={p.onFrom}
          onTo={p.onTo}
        />
        <button
          type="button"
          aria-label={t("chart.prev")}
          disabled={!p.canPrev}
          onClick={p.onPrev}
          className={sq}
        >
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <p
          className="m-0 min-w-0 text-sm text-[var(--color-muted)]"
          aria-live="polite"
        >
          <span className="sr-only">{t("chart.window")}: </span>
          {p.windowLabel}
        </p>
        <button
          type="button"
          aria-label={t("chart.next")}
          disabled={!p.canNext}
          onClick={p.onNext}
          className={sq}
        >
          <ChevronRight size={18} aria-hidden="true" />
        </button>
        {p.showToday && (
          <button type="button" onClick={p.onToday} className={btn}>
            {t("chart.today")}
          </button>
        )}
        <div
          role="radiogroup"
          aria-label={t("chart.view")}
          className="ml-auto flex gap-1"
        >
          {(["chart", "table"] as const).map((v) => (
            <button
              key={v}
              type="button"
              role="radio"
              aria-checked={p.view === v}
              onClick={() => p.onView(v)}
              className={`${btn} ${p.view === v ? "fs-selected" : ""}`}
            >
              {t(`chart.view.${v}`)}
            </button>
          ))}
        </div>
      </div>
      <div
        role="group"
        aria-label={t("chart.series")}
        className="flex flex-wrap gap-1.5"
      >
        {SERIES.map((s) => {
          const on = p.series.includes(s.key);
          return (
            <button
              key={s.key}
              type="button"
              aria-pressed={on}
              onClick={() => p.onToggleSeries(s.key)}
              className={`fs-control inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-xs font-semibold ${on ? "fs-selected" : "opacity-70"}`}
            >
              <span
                aria-hidden="true"
                className="inline-block h-0 w-4 border-t-[3px]"
                style={{
                  borderColor: s.color,
                  borderTopStyle: s.kind !== "actual" ? "dashed" : "solid",
                }}
              />
              {t(SERIES_LABEL[s.key])}
              <span className="sr-only">({t(`chart.series.${s.kind}`)})</span>
              {on && <Check size={12} aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
