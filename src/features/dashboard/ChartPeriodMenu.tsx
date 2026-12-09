import { useEffect, useId, useRef, useState } from "react";
import { useT } from "../../shared/i18n/locale-context";
import { CalendarDays, ChevronDown } from "../../shared/ui/icons";
import { SelectField } from "../../shared/ui/SelectField";
import { useFloating } from "../../shared/ui/use-floating";
import { RANGES, type RangeKey } from "./lib/chart-model";

/**
 * Single period control: one button (current period) that opens a popover with the presets and, for
 * "custom", the monthly From/To interval. Escape/outside pointer close it and focus returns to the
 * button; picking an option inside a portaled select is not an outside pointer.
 */
export function ChartPeriodMenu({
  range,
  onRange,
  monthOptions,
  from,
  to,
  onFrom,
  onTo,
}: {
  range: RangeKey;
  onRange: (r: RangeKey) => void;
  monthOptions: { value: string; label: string }[];
  from: string;
  to: string;
  onFrom: (m: string) => void;
  onTo: (m: string) => void;
}) {
  const t = useT();
  const id = useId();
  const [open, setOpen] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const floating = useFloating(
    open,
    trigger,
    panel,
    360,
    () => setOpen(false),
    "start",
  );
  useEffect(() => {
    if (open) panel.current?.focus({ preventScroll: true });
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    const pointer = (e: PointerEvent) => {
      const el = e.target as Element;
      if (el.closest?.('[role="listbox"], [role="option"]')) return;
      if (!panel.current?.contains(el) && !trigger.current?.contains(el))
        setOpen(false);
    };
    document.addEventListener("keydown", key);
    document.addEventListener("pointerdown", pointer);
    return () => {
      document.removeEventListener("keydown", key);
      document.removeEventListener("pointerdown", pointer);
    };
  }, [open]);
  return (
    <>
      <button
        ref={trigger}
        type="button"
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-controls={open ? id : undefined}
        onClick={() => setOpen((o) => !o)}
        className="fs-control inline-flex min-h-11 items-center gap-2 rounded-[var(--radius-md)] border px-3 text-sm font-semibold"
      >
        <CalendarDays size={16} aria-hidden="true" />
        <span className="sr-only">{t("chart.period")}: </span>
        {t(`chart.range.${range}`)}
        <ChevronDown size={16} aria-hidden="true" />
      </button>
      {open && (
        <div
          ref={panel}
          id={id}
          role="dialog"
          aria-label={t("chart.period")}
          tabIndex={-1}
          style={floating}
          className="fs-card z-40 grid w-[min(22rem,calc(100vw-1rem))] gap-3 p-3 shadow-lg outline-none"
        >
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
                aria-checked={range === r}
                onClick={() => onRange(r)}
                className={`fs-control inline-flex min-h-11 items-center rounded-[var(--radius-md)] border px-3 text-sm font-semibold ${range === r ? "fs-selected" : ""}`}
              >
                {t(`chart.range.${r}`)}
              </button>
            ))}
          </div>
          {range === "custom" && (
            <div className="grid gap-3">
              <SelectField
                label={t("chart.from")}
                value={from}
                onChange={onFrom}
                options={monthOptions}
                className="w-full"
              />
              <SelectField
                label={t("chart.to")}
                value={to}
                onChange={onTo}
                options={monthOptions.filter((o) => o.value >= from)}
                className="w-full"
              />
              <p className="m-0 text-xs text-[var(--color-muted)]">
                {t("chart.customHint")}
              </p>
            </div>
          )}
        </div>
      )}
    </>
  );
}
