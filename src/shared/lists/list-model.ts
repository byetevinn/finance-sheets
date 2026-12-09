import { normalizeText } from "../lib/normalize-text";

export type Density = "compact" | "detailed";

/**
 * Parses a user-typed amount ("1.234,56", "1234.56", "50") into integer cents. Empty or invalid
 * input is null (no bound), never zero.
 */
export function parseCents(input: string): number | null {
  const s = input.trim().replace(/[^\d.,]/g, "");
  if (!s) return null;
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  const sep = Math.max(lastComma, lastDot);
  // A trailing separator followed by 1-2 digits is the decimal part; anything else is grouping.
  const decimals = sep >= 0 && s.length - sep - 1 <= 2 && s.length - sep > 1;
  const intPart = (decimals ? s.slice(0, sep) : s).replace(/[.,]/g, "");
  const frac = decimals ? s.slice(sep + 1).padEnd(2, "0") : "00";
  if (!intPart) return null;
  const cents = Number(intPart) * 100 + Number(frac);
  return Number.isSafeInteger(cents) ? cents : null;
}

/**
 * Range filter on a balance. With a bound set, an unknown balance (null) is excluded: it can be
 * neither proven inside nor treated as zero.
 */
export function inCentsRange(
  value: number | null,
  min: number | null,
  max: number | null,
): boolean {
  if (min === null && max === null) return true;
  if (value === null) return false;
  return (min === null || value >= min) && (max === null || value <= max);
}

/** Accent/case-insensitive match of every query word against the given (already projected) texts. */
export function textMatches(
  query: string,
  texts: readonly (string | null | undefined)[],
): boolean {
  const words = normalizeText(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;
  const hay = normalizeText(texts.filter(Boolean).join(" "));
  return words.every((w) => hay.includes(w));
}

/** Compare with nulls always last, regardless of direction. */
export function compareNullable<T extends number | string>(
  a: T | null,
  b: T | null,
  dir: "asc" | "desc",
): number {
  if (a === null && b === null) return 0;
  if (a === null) return 1;
  if (b === null) return -1;
  const c =
    typeof a === "number" && typeof b === "number"
      ? a - b
      : String(a).localeCompare(String(b));
  return dir === "asc" ? c : -c;
}

export interface RowGroup<R> {
  key: string;
  label: string | null;
  rows: R[];
}

/** Stable grouping preserving the order of `rows`; a row belongs to exactly one group. */
export function groupRows<R>(
  rows: readonly R[],
  keyOf: (row: R) => { key: string; label: string | null },
): RowGroup<R>[] {
  const map = new Map<string, RowGroup<R>>();
  for (const r of rows) {
    const { key, label } = keyOf(r);
    const g = map.get(key) ?? { key, label, rows: [] };
    g.rows.push(r);
    map.set(key, g);
  }
  return [...map.values()];
}

/**
 * With values hidden, the monetary range and the balance sort are neutral (no hidden-value-derived
 * result, chip or count). Pure, so it also guards the state that was typed before hiding.
 */
export function neutralizeSensitive<
  F extends { min: string; max: string },
  S extends string,
>(filters: F, sort: S, hidden: boolean, fallback: S): { filters: F; sort: S } {
  if (!hidden) return { filters, sort };
  return {
    filters:
      filters.min || filters.max ? { ...filters, min: "", max: "" } : filters,
    sort: sort === "balance" ? fallback : sort,
  };
}
