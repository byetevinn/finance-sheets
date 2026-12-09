import { useLocale, useT } from "../../shared/i18n/locale-context";
import { Button } from "../../shared/ui/Button";
import type { SearchTarget } from "../search/search-index";
import { CurrencyText } from "../../shared/ui/CurrencyText";
import { ArrowDownLeft, ArrowUpRight } from "../../shared/ui/icons";
import { MetricCard } from "../../shared/ui/MetricCard";
import { ResponsiveTable } from "../../shared/ui/ResponsiveTable";
import type { PersonRow, Provisional } from "./lib/dashboard-model";

export function PeopleSection({
  people,
  onDrill,
}: {
  people: PersonRow[];
  onDrill?: (target: SearchTarget) => void;
}) {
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
          ...(onDrill
            ? [
                {
                  key: "d",
                  header: t("dash.col.actions"),
                  align: "end" as const,
                  render: (r: PersonRow) => (
                    <span className="flex flex-wrap justify-end gap-1">
                      <button
                        type="button"
                        className="fs-control min-h-11 rounded-[var(--radius-md)] border px-3 text-sm font-semibold"
                        aria-label={`${t("dash.openReceivables")}: ${r.name ?? ""}`}
                        onClick={() =>
                          onDrill({
                            section: "receivables",
                            personId: r.personId,
                          })
                        }
                      >
                        {t("dash.openReceivables")}
                      </button>
                      <button
                        type="button"
                        className="fs-control min-h-11 rounded-[var(--radius-md)] border px-3 text-sm font-semibold"
                        aria-label={`${t("dash.openPayables")}: ${r.name ?? ""}`}
                        onClick={() =>
                          onDrill({
                            section: "payables",
                            creditorId: r.personId,
                          })
                        }
                      >
                        {t("dash.openPayables")}
                      </button>
                    </span>
                  ),
                },
              ]
            : []),
        ]}
      />
    </section>
  );
}

export function ProvisionalSection({
  provisional,
  onDrill,
}: {
  provisional: Provisional;
  onDrill?: (target: SearchTarget) => void;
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
      <div className="metric-grid">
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
      {onDrill && (
        <div>
          <Button
            variant="ghost"
            onClick={() => onDrill({ section: "events" })}
          >
            {t("dash.openEvents")}
          </Button>
        </div>
      )}
    </section>
  );
}
