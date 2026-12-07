import type { Iso } from "./snapshot-view";

/** How reliable a due date is. Only a confirmed past date counts as late. */
export type DueKind = "confirmed" | "approximate" | "flexible" | "none";

export function dueKind(dueDate: Iso, precision: string | null): DueKind {
  if (!dueDate) return precision === "flexible" ? "flexible" : "none";
  if (precision === "approximate") return "approximate";
  if (precision === "flexible") return "flexible";
  return "confirmed";
}

export function isLate(kind: DueKind, dueDate: Iso, today: string): boolean {
  return kind === "confirmed" && !!dueDate && dueDate < today;
}

export const monthOf = (date: Iso): string | null =>
  date && /^\d{4}-\d{2}/.test(date) ? date.slice(0, 7) : null;
