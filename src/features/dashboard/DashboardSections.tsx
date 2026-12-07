import { useLocale, useT } from "../../shared/i18n/locale-context";
import { CurrencyText } from "../../shared/ui/CurrencyText";
import { ArrowDownLeft, ArrowUpRight } from "../../shared/ui/icons";
import { MetricCard } from "../../shared/ui/MetricCard";
import { ResponsiveTable } from "../../shared/ui/ResponsiveTable";
import type { PersonRow, Provisional } from "./lib/dashboard-model";

export function PeopleSection({ people }: { people: PersonRow[] }) {
  const t = useT();
  const locale = useLocale();
  const money = (cents: number | null) => (
    <CurrencyText cents={cents} locale={locale} />
  );
  return (
    <section aria-labelledby="dash-people" className="grid gap-3">
      <h3 id="dash-people" className="font-semibold">
        {t("dash.people")}
      </h3>
      <ResponsiveTable
        caption={t("dash.people")}
        rows={people}
        rowKey={(r) => r.personId}
        columns={[
          { key: "n", header: t("dash.col.person"), render: (r) => r.name },
          {
            key: "a",
            header: t("dash.receivable"),
            align: "end",
            render: (r) => money(r.receivableCents),
          },
          {
            key: "v",
            header: t("dash.overdue"),
            align: "end",
            render: (r) => money(r.overdueCents),
          },
          {
            key: "u",
            header: t("dash.undated"),
            align: "end",
            render: (r) => money(r.undatedCents),
          },
          {
            key: "s",
            header: t("dash.scheduled"),
            align: "end",
            render: (r) => money(r.scheduledCents),
          },
          {
            key: "p",
            header: t("dash.payable"),
            align: "end",
            render: (r) => money(r.payableCents),
          },
        ]}
      />
    </section>
  );
}

export function ProvisionalSection({
  provisional,
}: {
  provisional: Provisional;
}) {
  const t = useT();
  const locale = useLocale();
  const money = (cents: number | null) => (
    <CurrencyText cents={cents} locale={locale} />
  );
  return (
    <section
      aria-labelledby="dash-prov"
      className="grid gap-3 rounded-xl border border-dashed border-[var(--color-warning)] p-4"
    >
      <h3 id="dash-prov" className="font-semibold">
        {t("dash.provisional")} ({provisional.eventCount})
      </h3>
      <p className="text-sm text-[var(--color-muted)]">
        {t("dash.provisionalNote")}
      </p>
      <div className="grid gap-4 sm:grid-cols-2">
        <MetricCard
          icon={ArrowDownLeft}
          label={t("dash.receivable")}
          value={money(provisional.receivableCents)}
        />
        <MetricCard
          icon={ArrowUpRight}
          label={t("dash.payable")}
          value={money(provisional.payableCents)}
        />
      </div>
    </section>
  );
}
