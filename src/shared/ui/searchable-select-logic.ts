import { normalizeText } from "../lib/normalize-text";

export interface SelectOption {
  value: string;
  label: string;
}

/** Above this many options the selector gains an inner search field. */
export const SEARCHABLE_FROM = 8;

/** Local, accent- and case-insensitive narrowing; the empty query keeps every option. */
export function filterOptions(
  options: readonly SelectOption[],
  query: string,
): SelectOption[] {
  const needle = normalizeText(query.trim());
  return needle
    ? options.filter((o) => normalizeText(o.label).includes(needle))
    : [...options];
}

/** Keyboard step over `count` rows (wraps); unknown keys keep the index. */
export function moveActive(index: number, count: number, key: string): number {
  if (count === 0) return 0;
  if (key === "ArrowDown") return (index + 1) % count;
  if (key === "ArrowUp") return (index - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  return Math.min(index, count - 1);
}
