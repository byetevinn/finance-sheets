import { useLocale, useT } from "../../shared/i18n/locale-context";
import { CurrencyText } from "../../shared/ui/CurrencyText";
import {
  ArrowDownLeft,
  ArrowUpRight,
  CheckCircle,
} from "../../shared/ui/icons";
import { MetricCard } from "../../shared/ui/MetricCard";
import { HelpTip } from "../../shared/ui/Tooltip";
import type { AgendaTotals as Totals } from "./lib/agenda-model";

/** Month totals by nature (never mixed), with an explicit scope and a flag for unprovable plans. */
export function AgendaTotals({ totals }: { totals: Totals }) {
  const t = useT();
  const locale = useLocale();
  const money = (c: number | null) => (
    <CurrencyText cents={c} locale={locale} />
  );
  return (
    <section aria-label={t("agenda.totals")} className="grid gap-2">
      <div className="flex items-center gap-2">
        <h3 className="font-semibold">{t("agenda.totals")}</h3>
        <HelpTip
          label={t("agenda.totalsHelpLabel")}
          text={t("agenda.totalsHelp")}
        />
      </div>
      <p className="text-xs text-[var(--color-muted)]">{t("agenda.scope")}</p>
      <div className="metric-grid">
        <MetricCard
          icon={ArrowDownLeft}
          tone="income"
          label={t("agenda.totals.receivable")}
          value={money(totals.receivableCents)}
        />
        <MetricCard
          icon={ArrowUpRight}
          tone="expense"
          label={t("agenda.totals.payable")}
          value={money(totals.payableCents)}
        />
        <MetricCard
          icon={CheckCircle}
          label={t("agenda.totals.received")}
          value={money(totals.receivedCents)}
        />
        <MetricCard
          icon={CheckCircle}
          label={t("agenda.totals.paid")}
          value={money(totals.paidCents)}
        />
      </div>
      {totals.uncertainCount > 0 && (
        <p
          role="status"
          className="text-sm font-semibold text-[var(--color-warning)]"
        >
          {totals.uncertainCount} {t("agenda.uncertainCount")}
        </p>
      )}
    </section>
  );
}
