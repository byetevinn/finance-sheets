import { useLocale, useT } from "../../shared/i18n/locale-context";
import type { MessageKey } from "../../shared/i18n/messages";
import { formatCents } from "../../shared/ui/CurrencyText";
import { formatMonth } from "../../shared/lib/month";
import { SERIES, type ChartPoint, type SeriesKey } from "./lib/chart-model";

const LABEL: Record<SeriesKey, MessageKey> = {
  planned: "dash.planned",
  received: "dash.received",
  open: "dash.open",
  paidOut: "dash.paidOut",
};

/** Theme-token tooltip (graphite in dark). Unknown (null) is text, never R$ 0,00. */
export function ChartTooltip({
  active,
  payload,
  series,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: ChartPoint }>;
  series: readonly SeriesKey[];
}) {
  const t = useT();
  const locale = useLocale();
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="rounded-lg border border-[var(--color-border)] bg-[var(--color-surface)] p-3 text-sm text-[var(--color-fg)] shadow-md">
      <p className="font-semibold">{formatMonth(point.month, locale)}</p>
      {!point.hasData ? (
        <p className="text-[var(--color-muted)]">{t("chart.noRecords")}</p>
      ) : (
        <ul className="mt-1 grid gap-1">
          {SERIES.filter((s) => series.includes(s.key)).map((s) => {
            const v = point[s.key];
            return (
              <li
                key={s.key}
                className="flex items-center justify-between gap-4"
              >
                <span className="flex items-center gap-2">
                  <span
                    aria-hidden="true"
                    className="inline-block h-0 w-4 border-t-[3px]"
                    style={{
                      borderColor: s.color,
                      borderTopStyle: s.kind !== "actual" ? "dashed" : "solid",
                    }}
                  />
                  {t(LABEL[s.key])}
                </span>
                <span className="tabular-nums">
                  {v === null
                    ? t("chart.unknown")
                    : formatCents(v, locale).replace(/\s/g, " ")}
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
