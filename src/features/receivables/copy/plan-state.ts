import type { InstallmentView } from "../../../shared/lib/snapshot-view";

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

export function planStateOf(i: Pick<InstallmentView, "planState">): PlanState {
  if (!i.planState) return "unknown";
  const n = norm(i.planState);
  if (ACTIVE.has(n)) return "active";
  if (INACTIVE.has(n)) return "inactive";
  return "unknown";
}
