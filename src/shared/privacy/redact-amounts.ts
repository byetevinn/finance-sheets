import type { FinancialSnapshot } from "../../domain/financial-snapshot";
import { MASK } from "../ui/CurrencyText";

/** "R$ 1.234,56", "1.234,56", "12,50" or "12.50": amounts embedded in free text. */
const AMOUNT =
  /R\$\s*-?\d[\d.,]*|\b\d{1,3}(?:\.\d{3})+(?:,\d{2})?\b|\b\d+[.,]\d{2}\b/g;

/** Trade-off: only the amount-looking fragment is masked, ordinary text stays readable. */
export const redactAmounts = (text: string | null): string | null =>
  text === null ? null : text.replace(AMOUNT, MASK);

/**
 * Presentation projection for hidden financial values: free-text fields that may embed amounts get
 * the amount fragments masked. Numeric fields, dates and references are untouched.
 */
export function redactSnapshotAmounts(s: FinancialSnapshot): FinancialSnapshot {
  return {
    ...s,
    people: s.people.map((x) => ({ ...x, name: redactAmounts(x.name) })),
    debts: s.debts.map((x) => ({
      ...x,
      description: redactAmounts(x.description),
    })),
    debtGroups: s.debtGroups.map((x) => ({
      ...x,
      name: redactAmounts(x.name),
    })),
    payables: s.payables.map((x) => ({
      ...x,
      description: redactAmounts(x.description),
    })),
    events: s.events.map((x) => ({
      ...x,
      name: redactAmounts(x.name),
      origin: redactAmounts(x.origin),
      destination: redactAmounts(x.destination),
    })),
    participants: s.participants.map((x) => ({
      ...x,
      name: redactAmounts(x.name),
    })),
    expenses: s.expenses.map((x) => ({
      ...x,
      description: redactAmounts(x.description),
      category: x.category && redactAmounts(x.category),
    })),
  };
}
