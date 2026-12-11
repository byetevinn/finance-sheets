import { requireComplete } from "../../../domain/availability";
import { isLate } from "../../../shared/lib/due-kind";
import type { SnapshotView } from "../../../shared/lib/snapshot-view";
import { classifyDue } from "./due-classification";
import { planStateOf } from "../../../domain/plan-state";
import type { SummaryItem, SummaryWarning } from "./debt-summary-types";

export interface OpenItems {
  items: SummaryItem[];
  warnings: SummaryWarning[];
}

const sum = (xs: readonly { amountCents: number }[]) =>
  xs.reduce((t, x) => t + x.amountCents, 0);

/**
 * Proven open slices of a person. Uses the active installments' own balances (never the debt's
 * full balance as a monthly figure) and requires them to match the registered debt balance exactly.
 * An obligation that cannot be proven (null amount, unrecognized plan state, balance mismatch in
 * either direction, undetailed scheduled balance) is isolated: none of its amounts enter any total,
 * and a warning is raised. Groups are informational and never summed.
 */
export function collectOpenItems(
  s: SnapshotView,
  personId: string,
  today: string,
): OpenItems {
  const items: SummaryItem[] = [];
  const warnings: SummaryWarning[] = [];
  requireComplete(s, "copy");
  for (const debt of s.debts.filter((d) => d.personId === personId)) {
    const warn = (kind: SummaryWarning["kind"]) =>
      warnings.push({ kind, debtId: debt.id });
    const all = s.installments.filter((i) => i.debtId === debt.id);
    const balance = debt.balanceCents;
    if (balance === null) {
      warn("unknown");
      continue;
    }
    if (balance < 0) {
      // Overpayment or inconsistent data: never read as "no balance".
      warn("divergent");
      continue;
    }
    const {
      originalCents: orig,
      adjustmentCents: adj,
      receivedCents: rec,
    } = debt;
    if (
      orig !== null &&
      adj !== null &&
      rec !== null &&
      orig + adj - rec !== balance
    ) {
      warn("divergent");
      continue;
    }
    if (balance === 0) {
      // Paid debt: a still-open installment of a non-superseded plan contradicts it.
      if (
        all.some(
          (i) =>
            planStateOf(i) !== "inactive" &&
            (i.balanceCents === null || i.balanceCents > 0),
        )
      )
        warn("divergent");
      continue;
    }
    if (all.some((i) => planStateOf(i) === "unknown" && i.balanceCents !== 0)) {
      warn("unknownState");
      continue;
    }
    const active = all.filter((i) => planStateOf(i) === "active");
    if (active.some((i) => i.balanceCents === null)) {
      warn("unknown");
      continue;
    }
    if (active.some((i) => (i.balanceCents as number) < 0)) {
      warn("divergent");
      continue;
    }
    const positive = active.filter((i) => (i.balanceCents as number) > 0);
    const due = positive.map(classifyDue);
    const versions = new Set(positive.map((i) => i.version));
    // Duplicates are looked for in every active row (a zero-balance copy is still a duplicate);
    // rows without an installment number cannot be keyed and are not compared.
    const keys = active
      .filter((i) => i.number !== null)
      .map((i) => `${i.version}|${i.number}`);
    if (active.some((i) => !Number.isSafeInteger(i.balanceCents))) {
      warn("unknown"); // non-integer amount
      continue;
    }
    if (due.some((x) => x.kind === "unknown")) {
      warn("unknownDate"); // unrecognized/contradictory precision or nature, or invalid date
      continue;
    }
    if (versions.size > 1 || new Set(keys).size !== keys.length) {
      warn("divergent"); // coexisting plan versions or duplicated installment rows
      continue;
    }
    const slices: SummaryItem[] = positive.map((i, n) => {
      const c = due[n] as Exclude<(typeof due)[number], { kind: "unknown" }>;
      return {
        debtId: debt.id,
        description: debt.description,
        number: positive.length > 1 ? i.number : null,
        planNumber: i.number,
        dueDate: c.dueDate,
        dueKind: c.kind,
        late: c.kind === "monthly" ? false : isLate(c.kind, c.dueDate, today),
        amountCents: i.balanceCents as number,
      };
    });
    if (active.length > 0 && positive.length === 0) {
      warn("divergent"); // plan fully paid but the debt still shows a balance
      continue;
    }
    if (active.length === 0) {
      // No detailed plan: only a debt-level breakdown that fully explains the balance is usable.
      const { overdueCents: o, undatedCents: u, scheduledCents: p } = debt;
      // Every component must be a known, non-negative safe integer and explain the balance exactly.
      const ok = [o, u, p, balance].every(
        (x) => x !== null && Number.isSafeInteger(x) && x >= 0,
      );
      if (!ok || p !== 0 || (o as number) + (u as number) !== balance) {
        warn("unplaced");
        continue;
      }
      const base = { debtId: debt.id, description: debt.description };
      // Overdue without installment detail has no date: shown as overdue, never as a month.
      if ((o as number) > 0)
        slices.push({
          ...base,
          number: null,
          dueDate: null,
          dueKind: "none",
          late: true,
          amountCents: o as number,
        });
      if ((u as number) > 0)
        slices.push({
          ...base,
          number: null,
          dueDate: null,
          dueKind: "none",
          late: false,
          amountCents: u as number,
        });
    } else if (sum(slices) !== balance) {
      warn("divergent");
      continue;
    }
    items.push(...slices);
  }
  return { items, warnings };
}
