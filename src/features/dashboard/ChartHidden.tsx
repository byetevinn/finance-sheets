import { useT } from "../../shared/i18n/locale-context";
import { EyeOff } from "../../shared/ui/icons";

/**
 * Neutral placeholder rendered INSTEAD of any chart while values are hidden: the chart component is
 * never instantiated, so no series, scale, proportion or magnitude color is created or passed.
 */
export function ChartHidden() {
  const t = useT();
  return (
    <div
      role="note"
      className="flex h-64 w-full items-center justify-center gap-3 rounded-xl border border-dashed border-[var(--color-border-subtle)] p-4 text-sm text-[var(--color-muted)]"
    >
      <EyeOff size={20} />
      {t("privacy.chartHidden")}
    </div>
  );
}
