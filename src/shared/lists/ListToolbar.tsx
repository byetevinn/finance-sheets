import { useId, useState, type ReactNode } from "react";
import { useT } from "../i18n/locale-context";
import { Button } from "../ui/Button";
import { ChevronDown, ListFilter, Search } from "../ui/icons";
import { SelectField } from "../ui/SelectField";
import type { Density } from "./list-model";

export interface Option {
  value: string;
  label: string;
}

const seg =
  "fs-control inline-flex min-h-11 items-center justify-center rounded-[var(--radius-md)] border px-3 text-sm font-semibold";

/**
 * Shared toolbar of the list modules: local search (query is component state, never persisted),
 * main filters slot, sort, grouping, density and a collapsible advanced-filters panel.
 */
export function ListToolbar({
  query,
  onQuery,
  placeholder,
  filters,
  advanced,
  advancedActive,
  sort,
  sortOptions,
  onSort,
  groupBy,
  groupOptions,
  onGroupBy,
  density,
  onDensity,
  hasFilters,
  onClear,
}: {
  query: string;
  onQuery: (q: string) => void;
  placeholder: string;
  filters: ReactNode;
  advanced: ReactNode;
  advancedActive: boolean;
  sort: string;
  sortOptions: Option[];
  onSort: (v: string) => void;
  groupBy: string;
  groupOptions: Option[];
  onGroupBy: (v: string) => void;
  density: Density;
  onDensity: (d: Density) => void;
  hasFilters: boolean;
  onClear: () => void;
}) {
  const t = useT();
  const searchId = useId();
  const advId = useId();
  const [open, setOpen] = useState(advancedActive);
  return (
    <div className="grid gap-3">
      <div className="grid gap-1 text-sm font-medium text-[var(--color-muted)]">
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
      <div className="flex flex-wrap items-end gap-3">
        {filters}
        <SelectField
          label={t("list.sort")}
          value={sort}
          onChange={onSort}
          options={sortOptions}
        />
        <SelectField
          label={t("list.group")}
          value={groupBy}
          onChange={onGroupBy}
          allLabel={t("list.group.none")}
          options={groupOptions}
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
              className={`${seg} ${density === d ? "fs-selected" : ""}`}
            >
              {t(`list.density.${d}`)}
            </button>
          ))}
        </div>
        <button
          type="button"
          aria-expanded={open}
          aria-controls={advId}
          onClick={() => setOpen((o) => !o)}
          className={`${seg} gap-2`}
        >
          <ListFilter size={16} aria-hidden="true" />
          {t("list.advanced")}
          {advancedActive && <span aria-hidden="true">•</span>}
          <ChevronDown
            size={16}
            aria-hidden="true"
            className={open ? "rotate-180" : ""}
          />
        </button>
        {hasFilters && (
          <Button variant="ghost" onClick={onClear}>
            {t("filter.clear")}
          </Button>
        )}
      </div>
      <div
        id={advId}
        hidden={!open}
        className="flex flex-wrap items-end gap-3 rounded-[var(--radius-lg)] border border-[var(--color-border-subtle)] p-3"
      >
        {advanced}
      </div>
    </div>
  );
}
