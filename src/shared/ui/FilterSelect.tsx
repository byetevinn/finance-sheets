import { useId, useState } from "react";
import { useT } from "../i18n/locale-context";
import { normalizeText } from "../lib/normalize-text";

export interface FilterSelectProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  allLabel: string;
}

/** Above this many options a text box narrows the list (local, in memory, never persisted). */
const SEARCHABLE_FROM = 8;

export function FilterSelect({
  label,
  value,
  onChange,
  options,
  allLabel,
}: FilterSelectProps) {
  const t = useT();
  const id = useId();
  const [query, setQuery] = useState("");
  const searchable = options.length > SEARCHABLE_FROM;
  const needle = normalizeText(query.trim());
  const shown =
    searchable && needle
      ? options.filter(
          (o) => o.value === value || normalizeText(o.label).includes(needle),
        )
      : options;
  return (
    <div className="grid gap-1 text-sm font-medium text-[var(--color-muted)]">
      <label htmlFor={id}>{label}</label>
      {searchable && (
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label={t("filter.search")}
          placeholder={t("filter.search")}
          autoComplete="off"
          className="fs-control px-2 text-sm font-normal"
        />
      )}
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="fs-control px-2 text-sm font-normal"
      >
        <option value="">{allLabel}</option>
        {shown.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {searchable && needle && shown.length === (value ? 1 : 0) && (
        <span role="status" className="text-xs font-normal">
          {t("filter.noOptions")}
        </span>
      )}
    </div>
  );
}
