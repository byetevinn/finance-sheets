import { useLocale, useT } from "../../shared/i18n/locale-context";
import { CurrencyText } from "../../shared/ui/CurrencyText";
import { ArrowUpRight, CheckCircle } from "../../shared/ui/icons";
import { MetricCard } from "../../shared/ui/MetricCard";
import type { buildPayables } from "./lib/payables-model";

/** Totals of the (possibly cut) payables; unknown amounts stay unknown. */
export function PayableMetrics({
  totals,
}: {
  totals: ReturnType<typeof buildPayables>["totals"];
}) {
  const t = useT();
  const locale = useLocale();
  const money = (c: number | null) => (
    <CurrencyText cents={c} locale={locale} />
  );
  return (
    <div className="metric-grid">
      <MetricCard
        icon={ArrowUpRight}
        tone="expense"
        label={t("rec.balance")}
        value={money(totals.balanceCents)}
      />
      <MetricCard
        icon={CheckCircle}
        label={t("pay.paid")}
        value={money(totals.paidCents)}
      />
    </div>
  );
}
