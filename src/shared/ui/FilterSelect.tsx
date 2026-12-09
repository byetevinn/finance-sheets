import { SelectField, type SelectFieldProps } from "./SelectField";

export type FilterSelectProps = SelectFieldProps & { allLabel: string };

/** List filter: the shared select with a leading "all" row. */
export function FilterSelect(props: FilterSelectProps) {
  return <SelectField {...props} />;
}
