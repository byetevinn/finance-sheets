import { useId, type ReactNode } from "react";
import { useT } from "../i18n/locale-context";
import { Button } from "../ui/Button";
import { ListFilter, Search, SlidersHorizontal, X } from "../ui/icons";
import { SelectField } from "../ui/SelectField";
import type { Density } from "./list-model";
import { PanelButton } from "./PanelButton";

export interface Option {
  value: string;
  label: string;
}
export interface Chip {
  key: string;
  label: string;
  onRemove: () => void;
}

const seg =
  "fs-control inline-flex min-h-11 items-center justify-center rounded-[var(--radius-md)] border px-3 text-sm font-semibold";

/**
 * Shared compact toolbar: local search (≈400px), quick status filter, a "Filters" panel (everything
 * that narrows the list) and a "View" panel (sort, grouping, density), plus removable chips for the
 * active narrowing filters. The query is component state, never persisted.
 */
export function ListToolbar({
  query,
  onQuery,
  placeholder,
  status,
  filters,
  filtersCount,
  chips,
  sort,
  sortOptions,
  onSort,
  groupBy,
  groupOptions,
  onGroupBy,
  density,
  onDensity,
  onClear,
}: {
  query: string;
  onQuery: (q: string) => void;
  placeholder: string;
  status: { value: string; options: Option[]; onChange: (v: string) => void };
  /** Filter controls shown inside the Filters panel (person/creditor, month, advanced). */
  filters: ReactNode;
  filtersCount: number;
  chips: Chip[];
  sort: string;
  sortOptions: Option[];
  onSort: (v: string) => void;
  groupBy: string;
  groupOptions: Option[];
  onGroupBy: (v: string) => void;
  density: Density;
  onDensity: (d: Density) => void;
  onClear: () => void;
}) {
  const t = useT();
  const searchId = useId();
  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-end gap-3">
        <div className="grid min-w-[12rem] flex-1 gap-1 text-sm font-medium text-[var(--color-muted)] sm:max-w-[400px]">
          <label htmlFor={searchId}>{t("list.search")}</label>
          <div className="relative">
            <Search
              size={16}
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2"
            />
            <input
              id={searchId}
              type="search"
              value={query}
              onChange={(e) => onQuery(e.target.value)}
              placeholder={placeholder}
              autoComplete="off"
              className="fs-control min-h-11 w-full rounded-[var(--radius-md)] border pl-9 pr-3 text-[var(--color-fg)]"
            />
          </div>
        </div>
        <div
          role="radiogroup"
          aria-label={t("filter.status")}
          className="flex flex-wrap gap-1"
        >
          {[{ value: "", label: t("filter.all") }, ...status.options].map(
            (o) => (
              <button
                key={o.value}
                type="button"
                role="radio"
                aria-checked={status.value === o.value}
                onClick={() => status.onChange(o.value)}
                className={`${seg} ${status.value === o.value ? "fs-selected" : ""}`}
              >
                {o.label}
              </button>
            ),
          )}
        </div>
        <PanelButton
          label={t("list.filters")}
          icon={ListFilter}
          count={filtersCount}
        >
          {filters}
        </PanelButton>
        <PanelButton label={t("list.view")} icon={SlidersHorizontal}>
          <SelectField
            label={t("list.sort")}
            value={sort}
            onChange={onSort}
            options={sortOptions}
            className="w-full"
          />
          <SelectField
            label={t("list.group")}
            value={groupBy}
            onChange={onGroupBy}
            allLabel={t("list.group.none")}
            options={groupOptions}
            className="w-full"
          />
          <div
            role="radiogroup"
            aria-label={t("list.density")}
            className="flex gap-1"
          >
            {(["compact", "detailed"] as const).map((d) => (
              <button
                key={d}
                type="button"
                role="radio"
                aria-checked={density === d}
                onClick={() => onDensity(d)}
                className={`${seg} flex-1 ${density === d ? "fs-selected" : ""}`}
              >
                {t(`list.density.${d}`)}
              </button>
            ))}
          </div>
        </PanelButton>
      </div>
      {chips.length > 0 && (
        <ul
          aria-label={t("list.activeFilters")}
          className="m-0 flex list-none flex-wrap items-center gap-2 p-0"
        >
          {chips.map((c) => (
            <li key={c.key}>
              <button
                type="button"
                onClick={c.onRemove}
                aria-label={`${t("list.removeFilter")}: ${c.label}`}
                className="fs-control inline-flex min-h-9 items-center gap-1 rounded-full border px-3 text-sm"
              >
                {c.label}
                <X size={14} aria-hidden="true" />
              </button>
            </li>
          ))}
          <li>
            <Button variant="ghost" onClick={onClear}>
              {t("filter.clear")}
            </Button>
          </li>
        </ul>
      )}
    </div>
  );
}
