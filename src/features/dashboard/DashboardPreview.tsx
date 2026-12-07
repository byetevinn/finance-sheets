import { CurrencyText } from "../../shared/ui/CurrencyText";
import { MetricCard } from "../../shared/ui/MetricCard";
import { SectionHeader } from "../../shared/ui/SectionHeader";
import { StatusBadge, type Status } from "../../shared/ui/StatusBadge";
import { ResponsiveTable } from "../../shared/ui/ResponsiveTable";
import {
  translate,
  type Locale,
  type MessageKey,
} from "../../shared/i18n/messages";

// Fictional, static values only. Not wired to any data source (FS-07 owns the real dashboard).
const RECEIVABLE_CENTS = 520_000;
const PAYABLE_CENTS = 35_000;
const MONTHS = [
  { id: "2026-01", label: "2026-01", cents: 180_000 },
  { id: "2026-02", label: "2026-02", cents: 220_000 },
  { id: "2026-03", label: "2026-03", cents: 120_000 },
];
const EVENTS: { id: string; name: string; cents: number; status: Status }[] = [
  {
    id: "e1",
    name: "Fictional Beach Weekend",
    cents: 42_000,
    status: "provisional",
  },
  { id: "e2", name: "Fictional Team Dinner", cents: 15_000, status: "paid" },
  { id: "e3", name: "Fictional Road Trip", cents: -8_000, status: "pending" },
];

export function DashboardPreview({ locale = "pt-BR" }: { locale?: Locale }) {
  const t = (k: MessageKey) => translate(locale, k);
  return (
    <div className="grid gap-6">
      <SectionHeader
        title={t("nav.dashboard")}
        description={t("preview.notice")}
      />
      <div className="grid gap-4 sm:grid-cols-3">
        <MetricCard
          tone="income"
          label={t("preview.receivable")}
          value={<CurrencyText cents={RECEIVABLE_CENTS} locale={locale} />}
        />
        <MetricCard
          tone="expense"
          label={t("preview.payable")}
          value={<CurrencyText cents={PAYABLE_CENTS} locale={locale} />}
        />
        <MetricCard
          label={t("preview.net")}
          value={
            <CurrencyText
              cents={RECEIVABLE_CENTS - PAYABLE_CENTS}
              locale={locale}
            />
          }
        />
      </div>
      <section aria-labelledby="prev-months">
        <h3 id="prev-months" className="mb-2 font-semibold">
          {t("preview.months")}
        </h3>
        <div className="grid gap-4 sm:grid-cols-3">
          {MONTHS.map((m) => (
            <MetricCard
              key={m.id}
              label={m.label}
              value={<CurrencyText cents={m.cents} locale={locale} />}
            />
          ))}
        </div>
      </section>
      <section aria-labelledby="prev-events">
        <h3 id="prev-events" className="mb-2 font-semibold">
          {t("preview.events")}
        </h3>
        <ResponsiveTable
          caption={t("preview.events")}
          rows={EVENTS}
          rowKey={(e) => e.id}
          columns={[
            { key: "n", header: t("preview.events"), render: (e) => e.name },
            {
              key: "s",
              header: "Status",
              render: (e) => (
                <StatusBadge
                  status={e.status}
                  label={t(`status.${e.status}` as MessageKey)}
                />
              ),
            },
            {
              key: "v",
              header: "$",
              align: "end",
              render: (e) => (
                <CurrencyText cents={e.cents} locale={locale} tone="auto" />
              ),
            },
          ]}
        />
      </section>
    </div>
  );
}
