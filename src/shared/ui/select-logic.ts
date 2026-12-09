import { normalizeText } from "../lib/normalize-text";

export interface SelectOption {
  value: string;
  label: string;
}

/** From this many options the list gains an inner search field; shorter lists have none. */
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

/** Keyboard step over `count` rows (wraps); unknown keys keep the (clamped) index. */
export function moveActive(index: number, count: number, key: string): number {
  if (count === 0) return 0;
  if (key === "ArrowDown") return (index + 1) % count;
  if (key === "ArrowUp") return (index - 1 + count) % count;
  if (key === "Home") return 0;
  if (key === "End") return count - 1;
  if (key === "PageDown") return Math.min(index + 8, count - 1);
  if (key === "PageUp") return Math.max(index - 8, 0);
  return Math.min(index, count - 1);
}

/** Rows shown: the optional "all" row (only without a query) followed by the filtered options. */
export function visibleRows(
  options: readonly SelectOption[],
  query: string,
  allLabel?: string,
): SelectOption[] {
  const filtered = filterOptions(options, query);
  return allLabel !== undefined && !query.trim()
    ? [{ value: "", label: allLabel }, ...filtered]
    : filtered;
}
