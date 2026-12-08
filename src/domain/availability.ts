import type { FinancialSnapshot } from "./financial-snapshot";

export type SheetKey = Exclude<
  keyof FinancialSnapshot,
  "diagnostics" | "availability"
>;
export type ModuleKey =
  "dashboard" | "receivables" | "payables" | "events" | "copy";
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

// Dependencies include both display inputs and transitive reference validation.
const core: readonly SheetKey[] = [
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
];
export const moduleDependencies: Record<ModuleKey, readonly SheetKey[]> = {
  dashboard: core,
  receivables: [...core, "history"],
  payables: core,
  events: core,
  copy: core,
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
