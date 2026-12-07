/** All amounts are integer cents; dates use ISO yyyy-mm-dd or null. */
export interface FinancialRecord {
  id: string;
}

export interface FinancialSnapshot {
  people: FinancialRecord[];
  debts: FinancialRecord[];
  debtGroups: FinancialRecord[];
  agreements: FinancialRecord[];
  installments: FinancialRecord[];
  receipts: FinancialRecord[];
  payables: FinancialRecord[];
  payments: FinancialRecord[];
  events: FinancialRecord[];
  participants: FinancialRecord[];
  expenses: FinancialRecord[];
  splits: FinancialRecord[];
  settlements: FinancialRecord[];
}

export type IsoDate = string | null;
export type MoneyCents = number;
