import { useT } from "../../shared/i18n/locale-context";
import type { SnapshotView } from "../../shared/lib/snapshot-view";
import { FilterSelect } from "../../shared/ui/FilterSelect";
import { SelectField } from "../../shared/ui/SelectField";
import { useLocale } from "../../shared/i18n/locale-context";
import { formatMonth } from "../dashboard/lib/month";
import type { DebtBucket, ReceivableFilters } from "./lib/receivables-model";

export const BUCKETS: {
  id: DebtBucket;
  key: "status.overdue" | "status.undated" | "dash.scheduled" | "status.paid";
}[] = [
  { id: "overdue", key: "status.overdue" },
  { id: "undated", key: "status.undated" },
  { id: "scheduled", key: "dash.scheduled" },
  { id: "paid", key: "status.paid" },
];

type Patch = (p: Partial<ReceivableFilters>) => void;

export function MainFilters({
  snapshot,
  filters,
  months,
  set,
}: {
  snapshot: SnapshotView;
  filters: ReceivableFilters;
  months: string[];
  set: Patch;
}) {
  const t = useT();
  const locale = useLocale();
  return (
    <>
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
        options={months.map((m) => ({
          value: m,
          label: formatMonth(m, locale),
        }))}
      />
    </>
  );
}

const field =
  "fs-control min-h-11 w-full rounded-[var(--radius-md)] border px-3 text-[var(--color-fg)]";

export function AdvancedFilters({
  filters,
  categories,
  set,
}: {
  filters: ReceivableFilters;
  categories: string[];
  set: Patch;
}) {
  const t = useT();
  return (
    <>
      {categories.length > 0 && (
        <SelectField
          label={t("list.category")}
          allLabel={t("filter.all")}
          value={filters.category}
          onChange={(v) => set({ category: v })}
          options={categories.map((c) => ({ value: c, label: c }))}
        />
      )}
      <SelectField
        label={t("list.grouping")}
        allLabel={t("filter.all")}
        value={filters.grouping}
        onChange={(v) => set({ grouping: v as ReceivableFilters["grouping"] })}
        options={[
          { value: "with", label: t("list.grouping.with") },
          { value: "none", label: t("list.grouping.none") },
        ]}
      />
      <SelectField
        label={t("list.origin")}
        allLabel={t("filter.all")}
        value={filters.origin}
        onChange={(v) => set({ origin: v as ReceivableFilters["origin"] })}
        options={[
          { value: "event", label: t("list.origin.event") },
          { value: "direct", label: t("list.origin.direct") },
        ]}
      />
      {(["min", "max"] as const).map((k) => (
        <label
          key={k}
          className="grid w-full gap-1 text-sm font-medium text-[var(--color-muted)] sm:w-40"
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
  );
}
