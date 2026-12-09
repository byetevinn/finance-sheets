import { useMemo, useState } from "react";
import { useLocale, useT } from "../../shared/i18n/locale-context";
import type { SnapshotView } from "../../shared/lib/snapshot-view";
import { DetailPanel } from "../../shared/lists/DetailPanel";
import type { Density } from "../../shared/lists/list-model";
import { ListToolbar } from "../../shared/lists/ListToolbar";
import { Button } from "../../shared/ui/Button";
import { CurrencyText } from "../../shared/ui/CurrencyText";
import { EmptyState } from "../../shared/ui/EmptyState";
import {
  AlertTriangle,
  CalendarClock,
  CircleHelp,
  Wallet,
} from "../../shared/ui/icons";
import { MetricCard } from "../../shared/ui/MetricCard";
import { SectionHeader } from "../../shared/ui/SectionHeader";
import { useChangeAnimation } from "../../shared/ui/motion";
import {
  peekSearchIntent,
  useClearSearchIntent,
} from "../search/search-intent";
import { CopySummaryAction } from "./copy/CopySummaryDialog";
import { DebtDetails } from "./DebtDetails";
import { AdvancedFilters, BUCKETS, MainFilters } from "./ReceivableFilters";
import { ReceivableRows } from "./ReceivableRows";
import {
  buildReceivables,
  hasActiveFilters,
  NO_FILTERS,
  type ReceivableFilters,
} from "./lib/receivables-model";
import {
  RECEIVABLE_SORTS,
  sortReceivables,
  type ReceivableGroupBy,
  type ReceivableSort,
} from "./lib/receivables-organize";

export function ReceivablesView({
  snapshot,
  stale = false,
  initialSelectedId = null,
}: {
  snapshot: SnapshotView;
  stale?: boolean;
  /** Pre-opened detail (tests / deep link from memory); never read from the URL. */
  initialSelectedId?: string | null;
}) {
  const t = useT();
  const locale = useLocale();
  useClearSearchIntent("receivables");
  const [filters, setFilters] = useState<ReceivableFilters>(() => {
    const intent = peekSearchIntent("receivables");
    const id = intent?.personId;
    const bucket = BUCKETS.find((b) => b.id === intent?.bucket)?.id ?? "";
    return {
      ...NO_FILTERS,
      personId: id && snapshot.people.some((p) => p.id === id) ? id : "",
      bucket,
    };
  });
  const [sort, setSort] = useState<ReceivableSort>("due");
  const [groupBy, setGroupBy] = useState<ReceivableGroupBy>("");
  const [density, setDensity] = useState<Density>("detailed");
  const [selectedId, setSelectedId] = useState<string | null>(
    initialSelectedId,
  );
  const model = useMemo(
    () => buildReceivables(snapshot, filters),
    [snapshot, filters],
  );
  const rows = useMemo(
    () => sortReceivables(model.rows, sort),
    [model.rows, sort],
  );
  const selected = rows.find((r) => r.debt.id === selectedId) ?? null;
  const listRef = useChangeAnimation<HTMLDivElement>(
    JSON.stringify([filters, sort, groupBy]),
  );
  const filtered = hasActiveFilters(filters);
  const set = (patch: Partial<ReceivableFilters>) =>
    setFilters((f) => ({ ...f, ...patch }));
  const clear = () => setFilters(NO_FILTERS);
  const money = (c: number | null) => (
    <CurrencyText cents={c} locale={locale} />
  );
  const allSettled =
    model.allCount > 0 &&
    !filtered &&
    rows.every((r) => r.debt.balanceCents !== null && r.debt.balanceCents <= 0);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <SectionHeader title={t("nav.receivables")} />
      <ListToolbar
        query={filters.query}
        onQuery={(query) => set({ query })}
        placeholder={t("list.searchPlaceholder")}
        filters={
          <MainFilters
            snapshot={snapshot}
            filters={filters}
            months={model.months}
            set={set}
          />
        }
        advanced={
          <AdvancedFilters
            filters={filters}
            categories={model.categories}
            set={set}
          />
        }
        advancedActive={Boolean(
          filters.category ||
          filters.grouping ||
          filters.origin ||
          filters.min ||
          filters.max,
        )}
        sort={sort}
        sortOptions={RECEIVABLE_SORTS.map((s) => ({
          value: s,
          label: t(`list.sort.${s}`),
        }))}
        onSort={(v) => setSort(v as ReceivableSort)}
        groupBy={groupBy}
        groupOptions={(["person", "group", "status"] as const).map((g) => ({
          value: g,
          label: t(`list.group.${g}`),
        }))}
        onGroupBy={(v) => setGroupBy(v as ReceivableGroupBy)}
        density={density}
        onDensity={setDensity}
        hasFilters={filtered}
        onClear={clear}
      />

      {filters.personId && (
        <div>
          <CopySummaryAction
            snapshot={snapshot}
            personId={filters.personId}
            stale={stale}
          />
        </div>
      )}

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
      {filtered && (
        <p role="status" className="text-sm text-[var(--color-muted)]">
          {t("list.showing")} {rows.length} {t("list.of")} {model.allCount} ·{" "}
          {t("list.cut")}
        </p>
      )}

      {rows.length === 0 ? (
        <EmptyState
          title={t(
            filtered
              ? "filter.emptyFiltered"
              : model.allCount === 0
                ? "list.empty.none"
                : "state.emptyTitle",
          )}
          description={
            filtered
              ? undefined
              : t(
                  model.allCount === 0
                    ? "list.empty.noneBody"
                    : "state.emptyBody",
                )
          }
          action={
            filtered ? (
              <Button variant="secondary" onClick={clear}>
                {t("filter.clear")}
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div
          className={
            selected
              ? "grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(360px,440px)]"
              : "grid"
          }
        >
          <div ref={listRef} className="grid min-w-0 gap-3">
            {allSettled && (
              <p
                role="status"
                className="text-sm font-semibold text-[var(--color-income)]"
              >
                {t("list.empty.settled")} — {t("list.empty.settledBody")}
              </p>
            )}
            <ReceivableRows
              snapshot={snapshot}
              rows={rows}
              groupBy={groupBy}
              density={density}
              selectedId={selectedId}
              onSelect={setSelectedId}
              stale={stale}
            />
          </div>
          {selected && (
            <DetailPanel
              title={selected.debt.description ?? "—"}
              onClose={() => setSelectedId(null)}
            >
              <DebtDetails row={selected} />
            </DetailPanel>
          )}
        </div>
      )}
    </div>
  );
}
