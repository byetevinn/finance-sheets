import { indicatorsKnown, requireModule } from "./availability";
import type { FinancialSnapshot } from "./financial-snapshot";

export interface MonthlyTotals {
  month: string;
  forecastCents: number | null;
  openCents: number | null;
  receivedCents: number | null;
}

type Totals = Omit<MonthlyTotals, "month">;
function add(current: number | null, amount: number | null): number | null {
  if (current === null || amount === null) return null;
  if (!Number.isSafeInteger(amount) || !Number.isSafeInteger(current + amount))
    throw new Error("Invalid monetary amount");
  return current + amount;
}

/** Receipts without a date or linked due date remain outside monthly series. */
export function monthlyTotals(snapshot: FinancialSnapshot): MonthlyTotals[] {
  requireModule(snapshot, "dashboard");
  const months = new Map<string, Totals>();
  function get(month: string): Totals {
    let totals = months.get(month);
    if (!totals) {
      totals = { forecastCents: 0, openCents: 0, receivedCents: 0 };
      months.set(month, totals);
    }
    return totals;
  }
  for (const installment of snapshot.installments) {
    if (!installment.dueDate) continue;
    const totals = get(installment.dueDate.slice(0, 7));
    totals.forecastCents = add(
      totals.forecastCents,
      installment.historicalExpectedCents,
    );
    totals.openCents = add(totals.openCents, installment.balanceCents);
  }
  for (const receipt of snapshot.receipts) {
    const installment = snapshot.installments.find(
      (item) => item.id === receipt.installmentId,
    );
    const date = receipt.date ?? installment?.dueDate;
    if (!date) continue;
    const totals = get(date.slice(0, 7));
    totals.receivedCents = add(totals.receivedCents, receipt.amountCents);
  }
  // Fontes incompletas: os valores do mês ficam desconhecidos (a lista de meses é só o que foi validado).
  const plan = indicatorsKnown(snapshot, "installments");
  const received = indicatorsKnown(snapshot, "receipts", "installments");
  return [...months]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, totals]) => ({
      month,
      forecastCents: plan ? totals.forecastCents : null,
      openCents: plan ? totals.openCents : null,
      receivedCents: received ? totals.receivedCents : null,
    }));
}
