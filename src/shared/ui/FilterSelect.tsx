import { useId } from "react";
import { SearchableSelect } from "./SearchableSelect";
import { SEARCHABLE_FROM, type SelectOption } from "./searchable-select-logic";

export interface FilterSelectProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  allLabel: string;
}

/**
 * Filter control: a native select for short lists, a select with the search inside it for long ones.
 * Both share the same width, height and style so a row of filters stays aligned.
 */
export function FilterSelect({
  label,
  value,
  onChange,
  options,
  allLabel,
}: FilterSelectProps) {
  const id = useId();
  return (
    <div className="grid w-full min-w-0 content-start gap-1 text-sm font-medium text-[var(--color-muted)] sm:w-52">
      <label htmlFor={id}>{label}</label>
      {options.length > SEARCHABLE_FROM ? (
        <SearchableSelect
          id={id}
          value={value}
          onChange={onChange}
          options={options}
          allLabel={allLabel}
        />
      ) : (
        <select
          id={id}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="fs-control w-full px-2 text-sm font-normal"
        >
          <option value="">{allLabel}</option>
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
      )}
    </div>
  );
}
