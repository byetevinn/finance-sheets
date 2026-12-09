import { useEffect, useMemo, useState } from "react";
import { usePrivacy } from "../../shared/privacy/privacy-context";
import { formatMonth } from "../dashboard/lib/month";
import { useLocale, useT } from "../../shared/i18n/locale-context";
import type { SnapshotView } from "../../shared/lib/snapshot-view";
import { DetailPanel } from "../../shared/lists/DetailPanel";
import {
  neutralizeSensitive,
  type Density,
} from "../../shared/lists/list-model";
import { ListToolbar, type Chip } from "../../shared/lists/ListToolbar";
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
  type DebtBucket,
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
  const { hidden } = usePrivacy();
  const [rawFilters, setFilters] = useState<ReceivableFilters>(() => {
    const intent = peekSearchIntent("receivables");
    const id = intent?.personId;
    const bucket = BUCKETS.find((b) => b.id === intent?.bucket)?.id ?? "";
    return {
      ...NO_FILTERS,
      personId: id && snapshot.people.some((p) => p.id === id) ? id : "",
      bucket,
    };
  });
  const [rawSort, setSort] = useState<ReceivableSort>("due");
  // Hidden values: monetary range and balance sort are neutralized (derived) and the typed state is
  // dropped, so nothing is restored invisibly when values are shown again.
  const { filters, sort } = useMemo(
    () =>
      neutralizeSensitive(rawFilters, rawSort, hidden, "due" as ReceivableSort),
    [rawFilters, rawSort, hidden],
  );
  useEffect(() => {
    if (!hidden) return;
    setFilters((f) => (f.min || f.max ? { ...f, min: "", max: "" } : f));
    setSort((x) => (x === "balance" ? "due" : x));
  }, [hidden]);
  const [groupBy, setGroupBy] = useState<ReceivableGroupBy>("");
  const [density, setDensity] = useState<Density>("compact");
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const toggleGroup = (k: string) =>
    setCollapsed((c) => {
      const n = new Set(c);
      if (!n.delete(k)) n.add(k);
      return n;
    });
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
  const personName = snapshot.people.find((p) => p.id === filters.personId);
  const bucketDef = BUCKETS.find((b) => b.id === filters.bucket);
  const chips = [
    filters.bucket && {
      key: "bucket",
      label: `${t("filter.status")}: ${bucketDef ? t(bucketDef.key) : filters.bucket}`,
      onRemove: () => set({ bucket: "" }),
    },
    filters.personId && {
      key: "person",
      label: personName?.name ?? filters.personId,
      onRemove: () => set({ personId: "" }),
    },
    filters.month && {
      key: "month",
      label: formatMonth(filters.month, locale),
      onRemove: () => set({ month: "" }),
    },
    filters.category && {
      key: "category",
      label: filters.category,
      onRemove: () => set({ category: "" }),
    },
    filters.grouping && {
      key: "grouping",
      label: t(`list.grouping.${filters.grouping}`),
      onRemove: () => set({ grouping: "" }),
    },
    filters.origin && {
      key: "origin",
      label: t(`list.origin.${filters.origin}`),
      onRemove: () => set({ origin: "" }),
    },
  ].filter((c): c is Chip => Boolean(c));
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
        status={{
          value: filters.bucket,
          options: BUCKETS.map((b) => ({ value: b.id, label: t(b.key) })),
          onChange: (v) => set({ bucket: v as DebtBucket | "" }),
        }}
        filters={
          <>
            <MainFilters
              snapshot={snapshot}
              filters={filters}
              months={model.months}
              set={set}
            />
            <AdvancedFilters
              filters={filters}
              categories={model.categories}
              set={set}
              showAmounts={!hidden}
            />
          </>
        }
        filtersCount={
          [
            filters.personId,
            filters.month,
            filters.category,
            filters.grouping,
            filters.origin,
            !hidden && filters.min,
            !hidden && filters.max,
          ].filter(Boolean).length
        }
        chips={chips}
        sort={sort}
        sortOptions={RECEIVABLE_SORTS.filter(
          (x) => !(hidden && x === "balance"),
        ).map((x) => ({ value: x, label: t(`list.sort.${x}`) }))}
        onSort={(v) => setSort(v as ReceivableSort)}
        groupBy={groupBy}
        groupOptions={(["person", "group", "status"] as const).map((g) => ({
          value: g,
          label: t(`list.group.${g}`),
        }))}
        onGroupBy={(v) => {
          setGroupBy(v as ReceivableGroupBy);
          setCollapsed(new Set());
        }}
        density={density}
        onDensity={setDensity}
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
              collapsed={collapsed}
              onToggleGroup={toggleGroup}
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
