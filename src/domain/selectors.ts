import { indicatorsKnown, requireModule } from "./availability";
import type { FinancialSnapshot, MoneyCents } from "./financial-snapshot";

/** Missing balances remain unknown instead of being treated as zero. */
export function openTotals(snapshot: FinancialSnapshot): {
  receivableCents: MoneyCents | null;
  payableCents: MoneyCents | null;
  netCents: MoneyCents | null;
} {
  requireModule(snapshot, "dashboard");
  function sum(values: (number | null)[]): number | null {
    if (values.some((value) => value === null)) return null;
    if (values.some((value) => value !== null && !Number.isSafeInteger(value)))
      throw new Error("Invalid monetary amount");
    const total = values.reduce<number>(
      (result, value) => result + (value ?? 0),
      0,
    );
    if (!Number.isSafeInteger(total)) throw new Error("Invalid monetary total");
    return total;
  }
  // Aba incompleta: o total fica desconhecido, nunca a soma parcial dos registros válidos.
  const receivableCents = indicatorsKnown(snapshot, "debts")
    ? sum(snapshot.debts.map((debt) => debt.balanceCents))
    : null;
  const payableCents = indicatorsKnown(snapshot, "payables")
    ? sum(snapshot.payables.map((payable) => payable.balanceCents))
    : null;
  const difference =
    receivableCents === null || payableCents === null
      ? null
      : receivableCents - payableCents;
  if (difference !== null && !Number.isSafeInteger(difference))
    throw new Error("Invalid monetary total");
  return { receivableCents, payableCents, netCents: difference };
}
