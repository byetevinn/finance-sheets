/** Radio group rendered as selectable chips (check on the selected one); shared by the copy panels. */
import { Check } from "../../../shared/ui/icons";

export const OPTION =
  "fs-hover flex min-h-11 cursor-pointer items-center gap-2 rounded-lg border border-[var(--color-border-subtle)] bg-[var(--color-surface)] px-3 text-sm has-[:checked]:border-[var(--color-primary)] has-[:checked]:bg-[var(--color-primary-soft)] has-[:checked]:text-[var(--color-primary)] has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:disabled]:cursor-not-allowed has-[:disabled]:opacity-60";

export function Choice<T extends string>({
  legend,
  name,
  value,
  onChange,
  options,
  columns = "sm:grid-cols-2",
}: {
  legend: string;
  name: string;
  value: T;
  onChange: (v: T) => void;
  options: { id: T; label: string }[];
  columns?: string;
}) {
  return (
    <fieldset className="m-0 grid min-w-0 gap-2 border-0 p-0">
      <legend className="mb-1 p-0 text-sm font-semibold">{legend}</legend>
      <div className={`grid gap-2 ${columns}`}>
        {options.map((o) => (
          <label key={o.id} className={OPTION}>
            <input
              type="radio"
              name={name}
              checked={value === o.id}
              onChange={() => onChange(o.id)}
              className="sr-only"
            />
            <span className="grid size-4 shrink-0 place-items-center">
              {value === o.id && <Check size={16} aria-hidden="true" />}
            </span>
            {o.label}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function Toggle({
  label,
  help,
  checked,
  onChange,
  disabled = false,
}: {
  label: string;
  help?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  disabled?: boolean;
}) {
  return (
    <label className={OPTION}>
      <input
        type="checkbox"
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
      />
      <span className="grid">
        {label}
        {help && (
          <span className="text-xs font-normal text-[var(--color-muted)]">
            {help}
          </span>
        )}
      </span>
    </label>
  );
}
