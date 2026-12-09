import { useId } from "react";
import { ChevronDown } from "./icons";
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
        <div className="relative">
          <select
            id={id}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="fs-control w-full appearance-none py-0 pl-2 pr-8 text-sm font-normal"
          >
            <option value="">{allLabel}</option>
            {options.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
          <ChevronDown
            size={16}
            aria-hidden="true"
            className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2"
          />
        </div>
      )}
    </div>
  );
}
