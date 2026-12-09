import { useMemo, useState } from "react";
import { useLocale, useT } from "../../shared/i18n/locale-context";
import type { SnapshotView } from "../../shared/lib/snapshot-view";
import { useChangeAnimation } from "../../shared/ui/motion";
import { Button } from "../../shared/ui/Button";
import { CurrencyText } from "../../shared/ui/CurrencyText";
import { EmptyState } from "../../shared/ui/EmptyState";
import { FilterSelect } from "../../shared/ui/FilterSelect";
import { ArrowUpRight, CheckCircle } from "../../shared/ui/icons";
import { MetricCard } from "../../shared/ui/MetricCard";
import { SectionHeader } from "../../shared/ui/SectionHeader";
import {
  peekSearchIntent,
  useClearSearchIntent,
} from "../search/search-intent";
import { formatMonth } from "../dashboard/lib/month";
import {
  buildPayables,
  NO_PAYABLE_FILTERS,
  type PayableBucket,
  type PayableFilters,
} from "./lib/payables-model";
import { PayableCard } from "./PayableCard";

const BUCKETS: {
  id: PayableBucket;
  key: "status.overdue" | "status.undated" | "status.pending" | "status.paid";
}[] = [
  { id: "late", key: "status.overdue" },
  { id: "undated", key: "status.undated" },
  { id: "open", key: "status.pending" },
  { id: "paid", key: "status.paid" },
];

export function PayablesView({
  snapshot,
  today = new Date().toISOString().slice(0, 10),
}: {
  snapshot: SnapshotView;
  today?: string;
}) {
  const t = useT();
  const locale = useLocale();
  useClearSearchIntent("payables");
  const [filters, setFilters] = useState<PayableFilters>(() => {
    const id = peekSearchIntent("payables")?.creditorId;
    return id && snapshot.payables.some((x) => x.creditorId === id)
      ? { ...NO_PAYABLE_FILTERS, creditorId: id }
      : NO_PAYABLE_FILTERS;
  });
  const model = useMemo(
    () => buildPayables(snapshot, today, filters),
    [snapshot, today, filters],
  );
  const listRef = useChangeAnimation<HTMLDivElement>(JSON.stringify(filters));
  const hasFilters = Boolean(
    filters.creditorId || filters.bucket || filters.month,
  );
  const set = (patch: Partial<PayableFilters>) =>
    setFilters((f) => ({ ...f, ...patch }));
  const money = (c: number | null) => (
    <CurrencyText cents={c} locale={locale} />
  );
  const creditors = snapshot.people.filter((p) =>
    snapshot.payables.some((x) => x.creditorId === p.id),
  );

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <SectionHeader title={t("nav.payables")} />
      <div className="flex flex-wrap gap-3">
        <FilterSelect
          label={t("pay.creditor")}
          allLabel={t("dash.allPeople")}
          value={filters.creditorId}
          onChange={(v) => set({ creditorId: v })}
          options={creditors.map((p) => ({
            value: p.id,
            label: p.name ?? p.id,
          }))}
        />
        <FilterSelect
          label={t("filter.status")}
          allLabel={t("filter.all")}
          value={filters.bucket}
          onChange={(v) => set({ bucket: v as PayableBucket | "" })}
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
        {hasFilters && (
          <div className="flex items-end">
            <Button
              variant="ghost"
              onClick={() => setFilters(NO_PAYABLE_FILTERS)}
            >
              {t("filter.clear")}
            </Button>
          </div>
        )}
      </div>
      <div className="metric-grid">
        <MetricCard
          icon={ArrowUpRight}
          tone="expense"
          label={t("rec.balance")}
          value={money(model.totals.balanceCents)}
        />
        <MetricCard
          icon={CheckCircle}
          label={t("pay.paid")}
          value={money(model.totals.paidCents)}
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
                onClick={() => setFilters(NO_PAYABLE_FILTERS)}
              >
                {t("filter.clear")}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div ref={listRef} className="grid gap-3">
          {model.rows.map((r) => (
            <PayableCard key={r.payable.id} row={r} />
          ))}
        </div>
      )}
    </div>
  );
}
