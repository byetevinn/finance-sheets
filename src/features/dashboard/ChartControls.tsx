import type { ComponentType } from "react";
import { useT } from "../../shared/i18n/locale-context";
import { SelectField } from "../../shared/ui/SelectField";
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
  RANGES,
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
  /** Localized description of the period shown, e.g. "jan. 2026 – dez. 2026". */
  windowLabel: string;
  /** Monthly axis options for the custom interval. */
  monthOptions: { value: string; label: string }[];
  from: string;
  to: string;
  onFrom: (m: string) => void;
  onTo: (m: string) => void;
}

/** Type, series, period and navigation. Every state is exposed as text/aria, never by color alone. */
export function ChartControls(p: ChartControlsProps) {
  const t = useT();
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-end gap-x-6 gap-y-3">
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
                onClick={() => p.onType(ty)}
                className={`${btn} ${on ? "fs-selected" : ""}`}
              >
                <Icon size={16} aria-hidden="true" />
                {t(`chart.type.${ty}`)}
              </button>
            );
          })}
        </div>
        <div
          role="radiogroup"
          aria-label={t("chart.period")}
          className="flex flex-wrap gap-1"
        >
          {RANGES.map((r) => (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={p.range === r}
              onClick={() => p.onRange(r)}
              className={`${btn} ${p.range === r ? "fs-selected" : ""}`}
            >
              {t(`chart.range.${r}`)}
            </button>
          ))}
        </div>
      </div>
      {p.range === "custom" && (
        <div className="flex flex-wrap items-end gap-3">
          <SelectField
            label={t("chart.from")}
            value={p.from}
            onChange={p.onFrom}
            options={p.monthOptions}
            className="w-full sm:w-44"
          />
          <SelectField
            label={t("chart.to")}
            value={p.to}
            onChange={p.onTo}
            options={p.monthOptions.filter((o) => o.value >= p.from)}
            className="w-full sm:w-44"
          />
          <p className="text-xs text-[var(--color-muted)]">
            {t("chart.customHint")}
          </p>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          aria-label={t("chart.prev")}
          disabled={!p.canPrev}
          onClick={p.onPrev}
          className={`${btn} w-11 px-0`}
        >
          <ChevronLeft size={18} aria-hidden="true" />
        </button>
        <button
          type="button"
          aria-label={t("chart.next")}
          disabled={!p.canNext}
          onClick={p.onNext}
          className={`${btn} w-11 px-0`}
        >
          <ChevronRight size={18} aria-hidden="true" />
        </button>
        <button type="button" onClick={p.onToday} className={btn}>
          {t("chart.today")}
        </button>
        <p className="text-sm text-[var(--color-muted)]" aria-live="polite">
          {t("chart.window")}: {p.windowLabel}
        </p>
      </div>
      <div
        role="group"
        aria-label={t("chart.series")}
        className="flex flex-wrap gap-2"
      >
        {SERIES.map((s) => {
          const on = p.series.includes(s.key);
          return (
            <button
              key={s.key}
              type="button"
              aria-pressed={on}
              onClick={() => p.onToggleSeries(s.key)}
              className={`${btn} ${on ? "fs-selected" : ""}`}
            >
              <span
                aria-hidden="true"
                className="inline-block h-0 w-5 border-t-[3px]"
                style={{
                  borderColor: s.color,
                  borderTopStyle: s.kind !== "actual" ? "dashed" : "solid",
                }}
              />
              {t(SERIES_LABEL[s.key])}
              <span className="text-xs font-normal text-[var(--color-muted)]">
                ({t(`chart.series.${s.kind}`)})
              </span>
              {on && <Check size={14} aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
