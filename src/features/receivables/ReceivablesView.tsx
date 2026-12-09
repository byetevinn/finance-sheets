import { useMemo, useState } from "react";
import { useLocale, useT } from "../../shared/i18n/locale-context";
import type { SnapshotView } from "../../shared/lib/snapshot-view";
import { useChangeAnimation } from "../../shared/ui/motion";
import { Button } from "../../shared/ui/Button";
import { CurrencyText } from "../../shared/ui/CurrencyText";
import { EmptyState } from "../../shared/ui/EmptyState";
import { FilterSelect } from "../../shared/ui/FilterSelect";
import {
  AlertTriangle,
  CalendarClock,
  CircleHelp,
  Wallet,
} from "../../shared/ui/icons";
import { MetricCard } from "../../shared/ui/MetricCard";
import { SectionHeader } from "../../shared/ui/SectionHeader";
import { formatMonth } from "../dashboard/lib/month";
import {
  peekSearchIntent,
  useClearSearchIntent,
} from "../search/search-intent";
import { CopySummaryAction } from "./copy/CopySummaryDialog";
import { DebtCard } from "./DebtCard";
import {
  buildReceivables,
  NO_FILTERS,
  type DebtBucket,
  type ReceivableFilters,
} from "./lib/receivables-model";

const BUCKETS: {
  id: DebtBucket;
  key: "status.overdue" | "status.undated" | "dash.scheduled" | "status.paid";
}[] = [
  { id: "overdue", key: "status.overdue" },
  { id: "undated", key: "status.undated" },
  { id: "scheduled", key: "dash.scheduled" },
  { id: "paid", key: "status.paid" },
];

export function ReceivablesView({
  snapshot,
  stale = false,
}: {
  snapshot: SnapshotView;
  stale?: boolean;
}) {
  const t = useT();
  const locale = useLocale();
  useClearSearchIntent("receivables");
  const [filters, setFilters] = useState<ReceivableFilters>(() => {
    const id = peekSearchIntent("receivables")?.personId;
    return id && snapshot.people.some((p) => p.id === id)
      ? { ...NO_FILTERS, personId: id }
      : NO_FILTERS;
  });
  const model = useMemo(
    () => buildReceivables(snapshot, filters),
    [snapshot, filters],
  );
  const listRef = useChangeAnimation<HTMLDivElement>(JSON.stringify(filters));
  const hasFilters = Boolean(
    filters.personId || filters.bucket || filters.month,
  );
  const set = (patch: Partial<ReceivableFilters>) =>
    setFilters((f) => ({ ...f, ...patch }));
  const money = (c: number | null) => (
    <CurrencyText cents={c} locale={locale} />
  );

  // Rows sharing a group are shown together; group totals are informational and never added.
  const grouped = new Map<string, typeof model.rows>();
  for (const r of model.rows) {
    const key = r.group?.id ?? `single:${r.debt.id}`;
    grouped.set(key, [...(grouped.get(key) ?? []), r]);
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <SectionHeader title={t("nav.receivables")} />
      <div className="flex flex-wrap gap-3">
        <FilterSelect
          label={t("dash.person")}
          allLabel={t("dash.allPeople")}
          value={filters.personId}
          onChange={(v) => set({ personId: v })}
          options={snapshot.people.map((p) => ({
            value: p.id,
            label: p.name ?? p.id,
          }))}
        />
        <FilterSelect
          label={t("filter.status")}
          allLabel={t("filter.all")}
          value={filters.bucket}
          onChange={(v) => set({ bucket: v as DebtBucket | "" })}
          options={BUCKETS.map((b) => ({ value: b.id, label: t(b.key) }))}
        />
        <FilterSelect
          label={t("dash.month")}
          allLabel={t("filter.allMonths")}
          value={filters.month}
          onChange={(v) => set({ month: v })}
          options={model.months.map((m) => ({
            value: m,
            label: formatMonth(m, locale),
          }))}
        />
        {(filters.personId || filters.bucket || filters.month) && (
          <div className="flex items-end">
            <Button variant="ghost" onClick={() => setFilters(NO_FILTERS)}>
              {t("filter.clear")}
            </Button>
          </div>
        )}
        {filters.personId && (
          <div className="flex items-end">
            <CopySummaryAction
              snapshot={snapshot}
              personId={filters.personId}
              stale={stale}
            />
          </div>
        )}
      </div>

      <div className="metric-grid">
        <MetricCard
          icon={Wallet}
          tone="income"
          label={t("rec.balance")}
          value={money(model.totals.balanceCents)}
        />
        <MetricCard
          icon={AlertTriangle}
          tone="expense"
          label={t("dash.overdue")}
          value={money(model.totals.overdueCents)}
        />
        <MetricCard
          icon={CircleHelp}
          label={t("dash.undated")}
          value={money(model.totals.undatedCents)}
        />
        <MetricCard
          icon={CalendarClock}
          label={t("dash.scheduled")}
          value={money(model.totals.scheduledCents)}
        />
      </div>

      {model.rows.length === 0 ? (
        <EmptyState
          title={t(hasFilters ? "filter.emptyFiltered" : "state.emptyTitle")}
          description={hasFilters ? undefined : t("state.emptyBody")}
          action={
            hasFilters ? (
              <Button
                variant="secondary"
                onClick={() => setFilters(NO_FILTERS)}
              >
                {t("filter.clear")}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div ref={listRef} className="grid gap-4">
          {[...grouped.entries()].map(([key, rows]) => (
            <section
              key={key}
              aria-label={
                rows[0].group?.name ?? rows[0].debt.description ?? undefined
              }
              className="grid gap-2"
            >
              {rows[0].group && (
                <p className="text-sm text-[var(--color-muted)]">
                  <strong>{rows[0].group.name}</strong> · {t("rec.groupNote")}:{" "}
                  {money(rows[0].group.balanceCents)}
                </p>
              )}
              {rows.map((r) => (
                <DebtCard key={r.debt.id} row={r} />
              ))}
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
