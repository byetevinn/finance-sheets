import { useT } from "../../shared/i18n/locale-context";
import { useLocale } from "../../shared/i18n/locale-context";
import { CurrencyText } from "../../shared/ui/CurrencyText";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  CircleHelp,
  Wallet,
} from "../../shared/ui/icons";
import { MetricCard } from "../../shared/ui/MetricCard";
import type { SearchTarget } from "../search/search-index";
import type { Totals } from "./lib/dashboard-model";

/**
 * Current balances (today's position, not the period result). Net balance leads; receivable/payable
 * follow; the situation cards drill into the lists with the matching status filter.
 */
export function BalancesSection({
  totals,
  personId,
  onDrill,
}: {
  totals: Totals;
  personId: string;
  onDrill?: (target: SearchTarget) => void;
}) {
  const t = useT();
  const locale = useLocale();
  const money = (c: number | null) => (
    <CurrencyText cents={c} locale={locale} />
  );
  const who = personId || undefined;
  const go = (target: SearchTarget) =>
    onDrill ? () => onDrill(target) : undefined;
  const help = (key: "net" | "receivable" | "payable") => ({
    label: t("dash.help.label"),
    text: t(`dash.help.${key}`),
  });
  return (
    <section aria-labelledby="dash-balances" className="grid gap-4">
      <div>
        <h3 id="dash-balances" className="font-semibold">
          {t("dash.balances")}
        </h3>
        <p className="text-sm text-[var(--color-muted)]">
          {t("dash.nowVsPeriod")}
        </p>
      </div>
      <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr_1fr]">
        <MetricCard
          variant="primary"
          icon={Wallet}
          label={t("dash.net")}
          value={money(totals.netCents)}
          help={help("net")}
        />
        <MetricCard
          tone="income"
          icon={ArrowDownLeft}
          label={t("dash.receivable")}
          value={money(totals.receivableCents)}
          help={help("receivable")}
          onActivate={go({ section: "receivables", personId: who })}
        />
        <MetricCard
          tone="expense"
          icon={ArrowUpRight}
          label={t("dash.payable")}
          value={money(totals.payableCents)}
          help={help("payable")}
          onActivate={go({ section: "payables", creditorId: who })}
        />
      </div>
      <div className="metric-grid">
        <MetricCard
          tone="expense"
          variant="attention"
          icon={AlertTriangle}
          label={t("dash.overdue")}
          value={money(totals.overdueCents)}
          onActivate={go({
            section: "receivables",
            bucket: "overdue",
            personId: who,
          })}
        />
        <MetricCard
          icon={CircleHelp}
          label={t("dash.undated")}
          value={money(totals.undatedCents)}
          onActivate={go({
            section: "receivables",
            bucket: "undated",
            personId: who,
          })}
        />
        <MetricCard
          icon={CalendarClock}
          label={t("dash.scheduled")}
          value={money(totals.scheduledCents)}
          onActivate={go({
            section: "receivables",
            bucket: "scheduled",
            personId: who,
          })}
        />
      </div>
    </section>
  );
}
