import { compareNullable, textMatches } from "../../../shared/lists/list-model";
import type { PersonRow } from "./people-model";

export type PeopleSort = "name" | "receivable" | "payable" | "net";
export const PEOPLE_SORTS: readonly PeopleSort[] = [
  "name",
  "receivable",
  "payable",
  "net",
];
/** Sorts derived from amounts: neutralized while values are hidden (order would leak them). */
export const VALUE_SORTS: readonly PeopleSort[] = [
  "receivable",
  "payable",
  "net",
];

/** Local search over the privacy-projected name and nickname only (never amounts or IDs). */
export function filterPeople(
  rows: readonly PersonRow[],
  query: string,
): PersonRow[] {
  return rows.filter((r) =>
    textMatches(query, [r.person.name, r.person.nickname]),
  );
}

export function sortPeople(
  rows: readonly PersonRow[],
  by: PeopleSort,
): PersonRow[] {
  const cmp = (a: PersonRow, b: PersonRow): number => {
    switch (by) {
      case "name":
        return compareNullable(a.person.name, b.person.name, "asc");
      case "receivable":
        return compareNullable(a.receivable.cents, b.receivable.cents, "desc");
      case "payable":
        return compareNullable(a.payable.cents, b.payable.cents, "desc");
      case "net":
        return compareNullable(a.netCents, b.netCents, "desc");
    }
  };
  return [...rows].sort(
    (a, b) => cmp(a, b) || a.person.id.localeCompare(b.person.id),
  );
}
