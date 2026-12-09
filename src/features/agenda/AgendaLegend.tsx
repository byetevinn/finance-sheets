import { useT } from "../../shared/i18n/locale-context";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CalendarDays,
  CheckCircle,
  CircleHelp,
} from "../../shared/ui/icons";

/** Semantic legend of the calendar markers (icon + text; color is never the only signal). */
export function AgendaLegend() {
  const t = useT();
  const entries = [
    [ArrowDownLeft, t("agenda.kind.receivable")],
    [ArrowUpRight, t("agenda.kind.payable")],
    [CheckCircle, t("agenda.legend.done")],
    [CalendarDays, t("agenda.legend.event")],
    [CircleHelp, t("agenda.legend.uncertain")],
    [AlertTriangle, t("agenda.legend.overdue")],
  ] as const;
  return (
    <ul
      aria-label={t("agenda.legend")}
      className="m-0 flex list-none flex-wrap gap-x-4 gap-y-1 p-0 text-xs text-[var(--color-muted)]"
    >
      {entries.map(([Icon, label]) => (
        <li key={label} className="inline-flex items-center gap-1">
          <Icon size={12} aria-hidden="true" />
          {label}
        </li>
      ))}
      <li>{t("agenda.legend.today")}</li>
      <li>{t("agenda.legend.selected")}</li>
    </ul>
  );
}
