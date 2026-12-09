import type {
  InstallmentView,
  SnapshotView,
} from "../../../shared/lib/snapshot-view";
import { planStateOf } from "../../receivables/copy/plan-state";

/**
 * Why an installment's amount cannot be proven as a normal, countable obligation. Same invariants as
 * the copy summary (open-items.ts): an unrecognized plan state, coexisting plan versions, duplicated
 * rows or a plan that does not explain the debt balance. Uncertain rows are still listed (never
 * silently dropped) but stay out of every total.
 */
export type PlanUncertainty = "unknownState" | "divergent";

/** installment id → reason, only for uncertain rows. Inactive (superseded/cancelled) rows are not here. */
export function uncertainInstallments(
  s: SnapshotView,
): Map<string, PlanUncertainty> {
  const out = new Map<string, PlanUncertainty>();
  const byDebt = new Map<string | null, InstallmentView[]>();
  for (const i of s.installments) {
    if (planStateOf(i) === "inactive") continue;
    byDebt.set(i.debtId, [...(byDebt.get(i.debtId) ?? []), i]);
  }
  for (const [debtId, rows] of byDebt) {
    const mark = (reason: PlanUncertainty, list: InstallmentView[]) =>
      list.forEach((i) => out.set(i.id, reason));
    // A paid (zero-balance) row of unrecognized state contributes nothing to any total.
    if (rows.some((i) => planStateOf(i) === "unknown" && i.balanceCents !== 0))
      mark(
        "unknownState",
        rows.filter((i) => i.balanceCents !== 0),
      );
    else {
      const active = rows.filter((i) => planStateOf(i) === "active");
      const keys = active
        .filter((i) => i.number !== null)
        .map((i) => `${i.version}|${i.number}`);
      const open = active.filter((i) => i.balanceCents !== 0);
      const versions = new Set(open.map((i) => i.version));
      if (versions.size > 1 || new Set(keys).size !== keys.length)
        mark("divergent", active);
      else if (debtId) {
        const debt = s.debts.find((d) => d.id === debtId);
        const known = active.every((i) => i.balanceCents !== null);
        if (
          debt &&
          debt.balanceCents !== null &&
          known &&
          active.length > 0 &&
          active.reduce((t, i) => t + (i.balanceCents as number), 0) !==
            debt.balanceCents
        )
          mark("divergent", active);
      }
    }
  }
  return out;
}
