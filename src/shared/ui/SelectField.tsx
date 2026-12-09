import { useId } from "react";
import { Select, type SelectProps } from "./Select";

export interface SelectFieldProps extends Omit<SelectProps, "id"> {
  label: string;
  /** Wrapper width/layout; the default keeps a row of filters aligned. */
  className?: string;
}

/** Visible label + the shared Select, so every select in the app has the same look and behaviour. */
export function SelectField({
  label,
  className = "w-full sm:w-52",
  ...select
}: SelectFieldProps) {
  const id = useId();
  return (
    <div
      className={`grid min-w-0 content-start gap-1 text-sm font-medium text-[var(--color-muted)] ${className}`}
    >
      <label htmlFor={id}>{label}</label>
      <Select id={id} {...select} />
    </div>
  );
}
