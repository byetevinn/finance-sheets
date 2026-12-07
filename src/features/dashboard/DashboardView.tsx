import { useMemo, useState } from "react";
import { useLocale, useT } from "../../shared/i18n/locale-context";
import type { SnapshotView } from "../../shared/lib/snapshot-view";
import { CurrencyText, formatCents } from "../../shared/ui/CurrencyText";
import { EmptyState } from "../../shared/ui/EmptyState";
import { MetricCard } from "../../shared/ui/MetricCard";
import { ResponsiveTable } from "../../shared/ui/ResponsiveTable";
import { SectionHeader } from "../../shared/ui/SectionHeader";
import { buildDashboard, defaultMonth } from "./lib/dashboard-model";
import { formatMonth } from "./lib/month";
import { MonthlyChart } from "./MonthlyChart";

const SELECT =
  "min-h-11 rounded-lg border border-[var(--color-border)] bg-[var(--color-bg)] px-2 text-sm";

export function DashboardView({
  snapshot,
  today = new Date().toISOString().slice(0, 7),
}: {
  snapshot: SnapshotView;
  /** Current month (yyyy-mm); injectable for tests. */
  today?: string;
}) {
  const t = useT();
  const locale = useLocale();
  const [personId, setPersonId] = useState<string>("");
  const [chosenMonth, setChosenMonth] = useState<string | null>(null);
  const model = useMemo(
    () => buildDashboard(snapshot, personId || null),
    [snapshot, personId],
  );
  const { totals, months, people, provisional } = model;
  const month =
    months.find((m) => m.month === chosenMonth) ?? defaultMonth(months, today);
  const money = (cents: number) => (
    <CurrencyText cents={cents} locale={locale} />
  );

  return (
    <div className="grid gap-8">
      <SectionHeader
        title={t("nav.dashboard")}
        actions={
          <div className="flex flex-wrap gap-3">
            <label className="grid gap-1 text-sm font-medium">
              {t("dash.person")}
              <select
                className={SELECT}
                value={personId}
                onChange={(e) => setPersonId(e.target.value)}
              >
                <option value="">{t("dash.allPeople")}</option>
                {snapshot.people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-sm font-medium">
              {t("dash.month")}
              <select
                className={SELECT}
                value={month?.month ?? ""}
                disabled={months.length === 0}
                onChange={(e) => setChosenMonth(e.target.value)}
              >
                {months.map((m) => (
                  <option key={m.month} value={m.month}>
                    {formatMonth(m.month, locale)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        }
      />

      <section aria-labelledby="dash-balances" className="grid gap-4">
        <h3 id="dash-balances" className="font-semibold">
          {t("dash.balances")}
        </h3>
        <div className="grid gap-4 sm:grid-cols-3">
          <MetricCard
            tone="income"
            label={t("dash.receivable")}
            value={money(totals.receivableCents)}
          />
          <MetricCard
            tone="expense"
            label={t("dash.payable")}
            value={money(totals.payableCents)}
          />
          <MetricCard label={t("dash.net")} value={money(totals.netCents)} />
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <MetricCard
            tone="expense"
            label={t("dash.overdue")}
            value={money(totals.overdueCents)}
          />
          <MetricCard
            label={t("dash.undated")}
            value={money(totals.undatedCents)}
          />
          <MetricCard
            label={t("dash.scheduled")}
            value={money(totals.scheduledCents)}
          />
        </div>
      </section>

      <section aria-labelledby="dash-month" className="grid gap-4">
        <h3 id="dash-month" className="font-semibold">
          {t("dash.monthTitle")}
          {month ? ` · ${formatMonth(month.month, locale)}` : ""}
        </h3>
        {month ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCard
                label={t("dash.planned")}
                value={money(month.plannedCents)}
              />
              <MetricCard
                tone="income"
                label={t("dash.received")}
                value={money(month.receivedCents)}
                hint={
                  month.receivedByInstallmentCents
                    ? `${t("dash.byInstallment")}: ${formatCents(month.receivedByInstallmentCents, locale)}`
                    : undefined
                }
              />
              <MetricCard
                label={t("dash.open")}
                value={money(month.openCents)}
              />
              <MetricCard
                tone="expense"
                label={t("dash.paidOut")}
                value={money(month.paidOutCents)}
              />
            </div>
            <p className="text-sm text-[var(--color-muted)]">
              {t("dash.competence")}
            </p>
            <p className="text-sm">
              {t("dash.lifetime")}: {money(totals.lifetimeReceivedCents)}
              {totals.unreferencedReceivedCents > 0 && (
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

      {months.length > 0 && (
        <section aria-labelledby="dash-chart" className="grid gap-3">
          <h3 id="dash-chart" className="font-semibold">
            {t("dash.chart")}
          </h3>
          <p className="text-sm text-[var(--color-muted)]">
            {t("dash.chartHint")}
          </p>
          <MonthlyChart
            rows={months}
            formatValue={(c) => formatCents(c, locale)}
            formatTick={(c) =>
              new Intl.NumberFormat(locale, { notation: "compact" }).format(
                c / 100,
              )
            }
            labels={{
              title: t("dash.chart"),
              planned: t("dash.planned"),
              received: t("dash.received"),
              open: t("dash.open"),
            }}
          />
          <ResponsiveTable
            caption={t("dash.chart")}
            rows={months}
            rowKey={(r) => r.month}
            columns={[
              {
                key: "m",
                header: t("dash.col.month"),
                render: (r) => formatMonth(r.month, locale),
              },
              {
                key: "p",
                header: t("dash.planned"),
                align: "end",
                render: (r) => money(r.plannedCents),
              },
              {
                key: "r",
                header: t("dash.received"),
                align: "end",
                render: (r) => money(r.receivedCents),
              },
              {
                key: "o",
                header: t("dash.open"),
                align: "end",
                render: (r) => money(r.openCents),
              },
              {
                key: "x",
                header: t("dash.paidOut"),
                align: "end",
                render: (r) => money(r.paidOutCents),
              },
            ]}
          />
        </section>
      )}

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
            label={t("dash.receivable")}
            value={money(provisional.receivableCents)}
          />
          <MetricCard
            label={t("dash.payable")}
            value={money(provisional.payableCents)}
          />
        </div>
      </section>
    </div>
  );
}
