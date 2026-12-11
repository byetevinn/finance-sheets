import { useEffect, useMemo, useState } from "react";
import { usePrivacy } from "../../shared/privacy/privacy-context";
import { useLocale, useT } from "../../shared/i18n/locale-context";
import type { SnapshotView } from "../../shared/lib/snapshot-view";
import { ListEmptyState } from "../../shared/lists/ListEmptyState";
import { useCollapsedGroups } from "../../shared/lists/use-collapsed-groups";
import { DetailPanel } from "../../shared/lists/DetailPanel";
import {
  neutralizeSensitive,
  type Density,
} from "../../shared/lists/list-model";
import { ListToolbar, type Chip } from "../../shared/lists/ListToolbar";
import { FilterSelect } from "../../shared/ui/FilterSelect";
import { SectionHeader } from "../../shared/ui/SectionHeader";
import { SelectField } from "../../shared/ui/SelectField";
import { useChangeAnimation } from "../../shared/ui/motion";
import { BilateralShortcut } from "../search/BilateralShortcut";
import {
  peekSearchIntent,
  useClearSearchIntent,
} from "../search/search-intent";
import { formatMonth } from "../../shared/lib/month";
import {
  buildPayables,
  hasActivePayableFilters,
  NO_PAYABLE_FILTERS,
  type PayableBucket,
  type PayableFilters,
} from "./lib/payables-model";
import {
  PAYABLE_SORTS,
  sortPayables,
  type PayableGroupBy,
  type PayableSort,
} from "./lib/payables-organize";
import { PayableDetails } from "./PayableDetails";
import { PayableMetrics } from "./PayableMetrics";
import { PayableRows } from "./PayableRows";

const BUCKETS: {
  id: PayableBucket;
  key:
    | "status.overdue"
    | "status.undated"
    | "status.pending"
    | "status.paid"
    | "status.unknown";
}[] = [
  { id: "late", key: "status.overdue" },
  { id: "undated", key: "status.undated" },
  { id: "open", key: "status.pending" },
  { id: "paid", key: "status.paid" },
  { id: "unknown", key: "status.unknown" },
];

const field =
  "fs-control min-h-11 w-full rounded-[var(--radius-md)] border px-3 text-[var(--color-fg)]";

export function PayablesView({
  snapshot,
  today = new Date().toISOString().slice(0, 10),
  initialSelectedId = null,
}: {
  snapshot: SnapshotView;
  today?: string;
  initialSelectedId?: string | null;
}) {
  const t = useT();
  const locale = useLocale();
  useClearSearchIntent("payables");
  const { hidden } = usePrivacy();
  const [rawFilters, setFilters] = useState<PayableFilters>(() => {
    const intent = peekSearchIntent("payables");
    const id = intent?.creditorId;
    const bucket = BUCKETS.find((b) => b.id === intent?.bucket)?.id ?? "";
    return {
      ...NO_PAYABLE_FILTERS,
      creditorId:
        id && snapshot.payables.some((x) => x.creditorId === id) ? id : "",
      bucket,
    };
  });
  const [rawSort, setSort] = useState<PayableSort>("due");
  // Hidden values: monetary range and balance sort are neutralized (derived) and the typed state is
  // dropped, so nothing is restored invisibly when values are shown again.
  const { filters, sort } = useMemo(
    () =>
      neutralizeSensitive(rawFilters, rawSort, hidden, "due" as PayableSort),
    [rawFilters, rawSort, hidden],
  );
  useEffect(() => {
    if (!hidden) return;
    setFilters((f) => (f.min || f.max ? { ...f, min: "", max: "" } : f));
    setSort((x) => (x === "balance" ? "due" : x));
  }, [hidden]);
  const [groupBy, setGroupBy] = useState<PayableGroupBy>("");
  const [density, setDensity] = useState<Density>("compact");
  const groups = useCollapsedGroups();
  const [selectedId, setSelectedId] = useState<string | null>(
    initialSelectedId,
  );
  const model = useMemo(
    () => buildPayables(snapshot, today, filters),
    [snapshot, today, filters],
  );
  const rows = useMemo(
    () => sortPayables(model.rows, sort),
    [model.rows, sort],
  );
  const selected = rows.find((r) => r.payable.id === selectedId) ?? null;
  const listRef = useChangeAnimation<HTMLDivElement>(
    JSON.stringify([filters, sort, groupBy]),
  );
  const filtered = hasActivePayableFilters(filters);
  const set = (patch: Partial<PayableFilters>) =>
    setFilters((f) => ({ ...f, ...patch }));
  const clear = () => setFilters(NO_PAYABLE_FILTERS);
  const creditors = snapshot.people.filter((p) =>
    snapshot.payables.some((x) => x.creditorId === p.id),
  );
  const creditorName = creditors.find((p) => p.id === filters.creditorId);
  const bucketDef = BUCKETS.find((b) => b.id === filters.bucket);
  const chips = [
    filters.bucket && {
      key: "bucket",
      label: `${t("filter.status")}: ${bucketDef ? t(bucketDef.key) : filters.bucket}`,
      onRemove: () => set({ bucket: "" }),
    },
    filters.creditorId && {
      key: "creditor",
      label: creditorName?.name ?? filters.creditorId,
      onRemove: () => set({ creditorId: "" }),
    },
    filters.month && {
      key: "month",
      label: formatMonth(filters.month, locale),
      onRemove: () => set({ month: "" }),
    },
    filters.origin && {
      key: "origin",
      label: t(`list.origin.${filters.origin}`),
      onRemove: () => set({ origin: "" }),
    },
  ].filter((c): c is Chip => Boolean(c));
  const allSettled =
    model.allCount > 0 && !filtered && rows.every((r) => r.bucket === "paid");

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6">
      <SectionHeader title={t("nav.payables")} />
      <ListToolbar
        query={filters.query}
        onQuery={(query) => set({ query })}
        placeholder={t("list.searchPlaceholderPay")}
        status={{
          value: filters.bucket,
          options: BUCKETS.map((b) => ({ value: b.id, label: t(b.key) })),
          onChange: (v) => set({ bucket: v as PayableBucket | "" }),
        }}
        filters={
          <>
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
              label={t("dash.month")}
              allLabel={t("filter.allMonths")}
              value={filters.month}
              onChange={(v) => set({ month: v })}
              options={model.months.map((m) => ({
                value: m,
                label: formatMonth(m, locale),
              }))}
            />
            <SelectField
              label={t("list.origin")}
              allLabel={t("filter.all")}
              value={filters.origin}
              onChange={(v) => set({ origin: v as PayableFilters["origin"] })}
              options={[
                { value: "event", label: t("list.origin.event") },
                { value: "direct", label: t("list.origin.direct") },
              ]}
            />
            {!hidden &&
              (["min", "max"] as const).map((k) => (
                <label
                  key={k}
                  className="grid w-full gap-1 text-sm font-medium text-[var(--color-muted)]"
                >
                  {t(`list.${k}`)}
                  <input
                    inputMode="decimal"
                    value={filters[k]}
                    placeholder={t("list.valueHint")}
                    onChange={(e) => set({ [k]: e.target.value })}
                    className={field}
                  />
                </label>
              ))}
          </>
        }
        filtersCount={
          [
            filters.creditorId,
            filters.month,
            filters.origin,
            !hidden && filters.min,
            !hidden && filters.max,
          ].filter(Boolean).length
        }
        chips={chips}
        sort={sort}
        sortOptions={PAYABLE_SORTS.filter(
          (x) => !(hidden && x === "balance"),
        ).map((x) => ({ value: x, label: t(`list.sort.${x}`) }))}
        onSort={(v) => setSort(v as PayableSort)}
        groupBy={groupBy}
        groupOptions={(["creditor", "status", "origin"] as const).map((g) => ({
          value: g,
          label: t(`list.group.${g}`),
        }))}
        onGroupBy={(v) => {
          setGroupBy(v as PayableGroupBy);
          groups.reset();
        }}
        density={density}
        onDensity={setDensity}
        onClear={clear}
      />
      {filters.creditorId && (
        <div>
          <BilateralShortcut personId={filters.creditorId} />
        </div>
      )}
      <PayableMetrics totals={model.totals} />
      {filtered && (
        <p role="status" className="text-sm text-[var(--color-muted)]">
          {t("list.showing")} {rows.length} {t("list.of")} {model.allCount} ·{" "}
          {t("list.cut")}
        </p>
      )}
      {rows.length === 0 ? (
        <ListEmptyState
          filtered={filtered}
          allCount={model.allCount}
          onClear={clear}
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
            <PayableRows
              rows={rows}
              groupBy={groupBy}
              density={density}
              selectedId={selectedId}
              onSelect={setSelectedId}
              collapsed={groups.collapsed}
              onToggleGroup={groups.toggle}
              partial={model.partial}
            />
          </div>
          {selected && (
            <DetailPanel
              title={selected.payable.description ?? "—"}
              onClose={() => setSelectedId(null)}
            >
              <PayableDetails row={selected} snapshot={snapshot} />
            </DetailPanel>
          )}
        </div>
      )}
    </div>
  );
}
