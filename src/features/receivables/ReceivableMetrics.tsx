import { useLocale, useT } from "../../shared/i18n/locale-context";
import { CurrencyText } from "../../shared/ui/CurrencyText";
import {
  AlertTriangle,
  CalendarClock,
  CircleHelp,
  Wallet,
} from "../../shared/ui/icons";
import { MetricCard } from "../../shared/ui/MetricCard";
import type { ReceivablesModel } from "./lib/receivables-model";

/** Totals of the (possibly cut) receivables; unknown amounts stay unknown. */
export function ReceivableMetrics({
  totals,
}: {
  totals: ReceivablesModel["totals"];
}) {
  const t = useT();
  const locale = useLocale();
  const money = (c: number | null) => (
    <CurrencyText cents={c} locale={locale} />
  );
  return (
    <div className="metric-grid">
      <MetricCard
        icon={Wallet}
        tone="income"
        label={t("rec.balance")}
        value={money(totals.balanceCents)}
      />
      <MetricCard
        icon={AlertTriangle}
        tone="expense"
        label={t("dash.overdue")}
        value={money(totals.overdueCents)}
      />
      <MetricCard
        icon={CircleHelp}
        label={t("dash.undated")}
        value={money(totals.undatedCents)}
      />
      <MetricCard
        icon={CalendarClock}
        label={t("dash.scheduled")}
        value={money(totals.scheduledCents)}
      />
    </div>
  );
}
