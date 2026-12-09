import type { SnapshotView } from "../../../shared/lib/snapshot-view";
import { planStateOf } from "../../../domain/plan-state";

/** Verified state of the current plan of one debt, in integer centavos. */
export interface PlanProgress {
  /** Installments of the active plan (numbers are exactly 1..total). */
  total: number;
  /** Balance zero. */
  paid: number;
  /** Some received, balance still open. */
  partial: number;
  /** Nothing received, balance open. */
  open: number;
  originalCents: number;
  paidCents: number;
  remainingCents: number;
}

const safe = (n: number | null): n is number =>
  n !== null && Number.isSafeInteger(n) && n >= 0;

/**
 * Progress of the active plan, or null when it cannot be proven. Counts come from each
 * installment's own received/balance (never from an ordinal such as "installment 4 means 3 paid"),
 * and every row must reconcile (expected = received + balance). Requires one plan version, at
 * least two installments and numbers exactly 1..n, so "4/8" is only ever shown for a complete,
 * consistent plan.
 */
export function planProgress(
  s: SnapshotView,
  debtId: string,
): PlanProgress | null {
  const rows = s.installments.filter(
    (i) => i.debtId === debtId && planStateOf(i) === "active",
  );
  if (rows.length < 2) return null;
  if (new Set(rows.map((i) => i.version)).size !== 1) return null;
  const numbers = rows.map((i) => i.number);
  if (
    numbers.some((n) => n === null || !Number.isInteger(n)) ||
    new Set(numbers).size !== rows.length ||
    Math.min(...(numbers as number[])) !== 1 ||
    Math.max(...(numbers as number[])) !== rows.length
  )
    return null;
  const out: PlanProgress = {
    total: rows.length,
    paid: 0,
    partial: 0,
    open: 0,
    originalCents: 0,
    paidCents: 0,
    remainingCents: 0,
  };
  for (const i of rows) {
    if (
      !safe(i.expectedCents) ||
      !safe(i.receivedCents) ||
      !safe(i.balanceCents)
    )
      return null;
    if (i.expectedCents !== i.receivedCents + i.balanceCents) return null;
    if (i.balanceCents === 0) out.paid++;
    else if (i.receivedCents > 0) out.partial++;
    else out.open++;
    out.originalCents += i.expectedCents;
    out.paidCents += i.receivedCents;
    out.remainingCents += i.balanceCents;
  }
  return out;
}
