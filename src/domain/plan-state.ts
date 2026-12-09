import type { Installment as InstallmentView } from "./financial-snapshot";

export type PlanState = "active" | "inactive" | "unknown";

/**
 * Only explicitly recognized canonical values count. The real vocabulary of the sheet's "Estado do
 * plano" column is not catalogued in the contract, so anything else (including empty) is
 * "unknown": never assumed active, never assumed paid/superseded. Exact match, no prefixes.
 * The owner must confirm these lists (see docs/guides/copy-summary.md).
 */
const ACTIVE = new Set(["active", "ativo", "ativa"]);
const INACTIVE = new Set([
  "superseded",
  "substituido",
  "substituida",
  "cancelled",
  "canceled",
  "cancelado",
  "cancelada",
]);

const norm = (s: string) =>
  s.normalize("NFD").replace(/[̀-ͯ]/g, "").trim().toLowerCase();

export function planStateOf(
  i: Pick<InstallmentView, "planState"> & { status?: string | null },
): PlanState {
  if (!i.planState) return "unknown";
  const n = norm(i.planState);
  if (INACTIVE.has(n)) return "inactive";
  if (!ACTIVE.has(n)) return "unknown";
  // An "active" plan whose own status says cancelled/superseded is a conflict, not an active slice.
  return i.status && INACTIVE.has(norm(i.status)) ? "unknown" : "active";
}
