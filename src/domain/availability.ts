import type { FinancialSnapshot } from "./financial-snapshot";

export type SheetKey = Exclude<
  keyof FinancialSnapshot,
  "diagnostics" | "availability"
>;
export type ModuleKey =
  | "dashboard"
  | "receivables"
  | "payables"
  | "events"
  | "copy"
  | "agenda"
  | "people";
export interface IntegrationDiagnostic {
  sheet: string;
  field: string | null;
  category: string;
  severity: "error";
  action: "check_sheet";
}
export interface SnapshotAvailability {
  unavailable: SheetKey[];
  diagnostics: IntegrationDiagnostic[];
}

// Dependencies include displayed inputs and source tables of calculated balances.
export const moduleDependencies: Record<ModuleKey, readonly SheetKey[]> = {
  dashboard: [
    "people",
    "debts",
    "debtGroups",
    "agreements",
    "installments",
    "receipts",
    "payables",
    "payments",
    "events",
    "participants",
    "expenses",
    "splits",
    "settlements",
  ],
  receivables: [
    "people",
    "debts",
    "debtGroups",
    "agreements",
    "installments",
    "receipts",
    "history",
  ],
  payables: ["people", "payables", "payments"],
  events: [
    "people",
    "events",
    "participants",
    "expenses",
    "splits",
    "settlements",
  ],
  agenda: [
    "people",
    "debts",
    "installments",
    "receipts",
    "payables",
    "payments",
    "events",
    "participants",
  ],
  /** The Central only needs the person registry; each financial side degrades on its own. */
  people: ["people"],
  copy: [
    "people",
    "debts",
    "debtGroups",
    "installments",
    "agreements",
    "receipts",
  ],
};

export function moduleAvailable(
  snapshot: FinancialSnapshot,
  module: ModuleKey,
): boolean {
  return !snapshot.availability?.unavailable.some((key) =>
    moduleDependencies[module].includes(key),
  );
}
export function requireModule(
  snapshot: FinancialSnapshot,
  module: ModuleKey,
): void {
  if (!moduleAvailable(snapshot, module))
    throw new Error("Module data unavailable");
}
