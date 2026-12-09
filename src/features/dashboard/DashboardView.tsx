import { useMemo, useState } from "react";
import { useLocale, useT } from "../../shared/i18n/locale-context";
import type { SnapshotView } from "../../shared/lib/snapshot-view";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  CalendarDays,
  CheckCircle,
  CircleHelp,
  Clock,
  Wallet,
} from "../../shared/ui/icons";
import { HelpTip } from "../../shared/ui/Tooltip";
import { CurrencyText, useMoneyText } from "../../shared/ui/CurrencyText";
import { EmptyState } from "../../shared/ui/EmptyState";
import { MetricCard } from "../../shared/ui/MetricCard";
import { ResponsiveTable } from "../../shared/ui/ResponsiveTable";
import { SectionHeader } from "../../shared/ui/SectionHeader";
import { buildDashboard, defaultMonth } from "./lib/dashboard-model";
import { formatMonth } from "./lib/month";
import {
  formatCompact,
  formatMonthShort,
} from "../../shared/lib/format-locale";
import { DiagnosticsPanel } from "./DiagnosticsPanel";
import { PeopleSection, ProvisionalSection } from "./DashboardSections";
import { ChartHidden } from "./ChartHidden";
import { MonthlyChart } from "./MonthlyChart";
import { usePrivacy } from "../../shared/privacy/privacy-context";

const SELECT = "fs-control px-2 text-sm";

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
  const moneyText = useMoneyText(locale);
  const { hidden: valuesHidden } = usePrivacy();
  const money = (cents: number | null) => (
    <CurrencyText cents={cents} locale={locale} />
  );

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-8">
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

      <DiagnosticsPanel diagnostics={snapshot.diagnostics} />

      <section aria-labelledby="dash-balances" className="grid gap-4">
        <h3 id="dash-balances" className="font-semibold">
          {t("dash.balances")}
        </h3>
        <div className="metric-grid">
          <MetricCard
            tone="income"
            icon={ArrowDownLeft}
            label={t("dash.receivable")}
            value={money(totals.receivableCents)}
          />
          <MetricCard
            tone="expense"
            icon={ArrowUpRight}
            label={t("dash.payable")}
            value={money(totals.payableCents)}
          />
          <MetricCard
            variant="primary"
            icon={Wallet}
            label={t("dash.net")}
            value={money(totals.netCents)}
          />
        </div>
        <div className="metric-grid">
          <MetricCard
            tone="expense"
            variant="attention"
            icon={AlertTriangle}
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
      </section>

      <section aria-labelledby="dash-month" className="grid gap-4">
        <div className="flex items-center gap-1">
          <h3 id="dash-month" className="font-semibold">
            {t("dash.monthTitle")}
            {month ? ` · ${formatMonth(month.month, locale)}` : ""}
          </h3>
          <HelpTip label={t("dash.helpLabel")} text={t("dash.helpText")} />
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

      {months.length > 0 && (
        <section aria-labelledby="dash-chart" className="grid gap-3">
          <div className="flex items-center gap-2">
            <h3 id="dash-chart" className="font-semibold">
              {t("dash.chart")}
            </h3>
            <HelpTip
              label={t("dash.chartHelpLabel")}
              text={t("dash.chartHint")}
            />
          </div>
          {valuesHidden ? (
            <ChartHidden />
          ) : (
            <MonthlyChart
              rows={months}
              formatValue={(c) => moneyText(c)}
              formatMonthTick={(m) => formatMonthShort(m, locale, m)}
              formatMonthLabel={(m) => formatMonth(m, locale)}
              formatTick={(c) => formatCompact(c / 100, locale)}
              labels={{
                title: t("dash.chart"),
                planned: t("dash.planned"),
                received: t("dash.received"),
                open: t("dash.open"),
              }}
            />
          )}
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

      <PeopleSection people={people} />

      <ProvisionalSection provisional={provisional} />
    </div>
  );
}
