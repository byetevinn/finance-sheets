import { useLocale, useT } from "../../shared/i18n/locale-context";
import { CurrencyText, useMoneyText } from "../../shared/ui/CurrencyText";
import { EmptyState } from "../../shared/ui/EmptyState";
import {
  ArrowUpRight,
  CalendarDays,
  CheckCircle,
  Clock,
} from "../../shared/ui/icons";
import { MetricCard } from "../../shared/ui/MetricCard";
import { HelpTip } from "../../shared/ui/Tooltip";
import type { MonthRow, Totals } from "./lib/dashboard-model";
import { formatMonth } from "../../shared/lib/month";

/** Period result (movements of the chosen month), kept apart from the current balances above. */
export function MonthResult({
  month,
  totals,
}: {
  month: MonthRow | undefined;
  totals: Totals;
}) {
  const t = useT();
  const locale = useLocale();
  const moneyText = useMoneyText(locale);
  const money = (c: number | null) => (
    <CurrencyText cents={c} locale={locale} />
  );
  return (
    <section aria-labelledby="dash-month" className="grid gap-4">
      <div className="flex items-center gap-1">
        <h3 id="dash-month" className="font-semibold">
          {t("dash.monthTitle")}
          {month ? ` · ${formatMonth(month.month, locale)}` : ""}
        </h3>
        <HelpTip label={t("dash.help.label")} text={t("dash.help.month")} />
      </div>
      {month ? (
        <>
          <div className="metric-grid">
            <MetricCard
              icon={CalendarDays}
              label={t("dash.planned")}
              value={money(month.plannedCents)}
            />
            <MetricCard
              tone="income"
              icon={CheckCircle}
              label={t("dash.received")}
              value={money(month.receivedCents)}
              hint={
                month.receivedByInstallmentCents
                  ? `${t("dash.byInstallment")}: ${moneyText(month.receivedByInstallmentCents)}`
                  : undefined
              }
            />
            <MetricCard
              icon={Clock}
              label={t("dash.open")}
              value={money(month.openCents)}
            />
            <MetricCard
              tone="expense"
              icon={ArrowUpRight}
              label={t("dash.paidOut")}
              value={money(month.paidOutCents)}
            />
          </div>
          <p className="text-sm text-[var(--color-muted)]">
            {t("dash.competence")}
          </p>
          <p className="text-sm">
            {t("dash.lifetime")}: {money(totals.lifetimeReceivedCents)}
            {(totals.unreferencedReceivedCents === null ||
              totals.unreferencedReceivedCents > 0) && (
              <>
                {" "}
                · {t("dash.unreferenced")}:{" "}
                {money(totals.unreferencedReceivedCents)}
              </>
            )}
          </p>
        </>
      ) : (
        <EmptyState title={t("dash.noMonths")} />
      )}
    </section>
  );
}
