/**
 * Presentation aliases over the canonical domain snapshot (src/domain/financial-snapshot.ts).
 * No copies of the model live here. Money = integer cents or null (unknown, never coerced to zero);
 * dates = ISO yyyy-mm-dd or null (unknown).
 */
export type {
  Agreement as AgreementView,
  Debt as DebtView,
  DebtGroup as DebtGroupView,
  Event as EventView,
  Expense as ExpenseView,
  FinancialSnapshot as SnapshotView,
  History as HistoryView,
  Installment as InstallmentView,
  IsoDate as Iso,
  Participant as ParticipantView,
  Payable as PayableView,
  Payment as PaymentView,
  Person as PersonView,
  Receipt as ReceiptView,
  Settlement as SettlementView,
  Split as SplitView,
} from "../../domain/financial-snapshot";

export type Cents = number | null;
export type MonthKey = string | null;

/** Sum that stays unknown (null) when any component is unknown. */
export function sumKnown(values: readonly (number | null)[]): number | null {
  let total = 0;
  for (const v of values) {
    if (v === null) return null;
    total += v;
  }
  return total;
}
