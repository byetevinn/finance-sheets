import type { FinancialSnapshot } from "../../domain/financial-snapshot";
import type {
  IntegrationDiagnostic,
  SheetKey,
} from "../../domain/availability";
import { sheetSchemas } from "./schema";
import { SchemaError } from "./header-contract";
import { readTable } from "./read-table";
import { validatePartialSnapshot } from "./partial-validation";
import { diagnoseSpecialReferences } from "./special-validation";

import type { SheetReadResult } from "./read-sheet-values";
export type { SheetReadResult } from "./read-sheet-values";

export function assembleSnapshot(
  inputs: readonly SheetReadResult[],
): FinancialSnapshot {
  const result: Record<string, unknown> = {};
  const rawRows: Record<string, unknown[][]> = {};
  const unavailable: SheetKey[] = [];
  const diagnostics: IntegrationDiagnostic[] = [];
  const fail = (
    key: SheetKey,
    sheet: string,
    field: string | null,
    category: string,
  ) => {
    unavailable.push(key);
    diagnostics.push({
      sheet,
      field,
      category,
      severity: "error",
      action: "check_sheet",
    });
    result[key] = [];
    rawRows[key] = [];
  };
  for (const schema of sheetSchemas) {
    const matching = inputs.filter(
      (item) => item.key === schema.key && item.sheet === schema.name,
    );
    const input = matching[0];
    if (matching.length !== 1 || !input || !input.ok) {
      const safeCategories = [
        "missing_or_duplicate_sheet",
        "invalid_grid",
        "grid_limit_exceeded",
        "cell_limit_exceeded",
        "invalid_range",
        "invalid_values",
      ];
      const category =
        input && !input.ok && safeCategories.includes(input.diagnostic.category)
          ? input.diagnostic.category
          : "read_failure";
      fail(schema.key, schema.name, null, category);
      continue;
    }
    try {
      const { records, canonicalRows } = readTable(schema, input.rows);
      result[schema.key] = records;
      rawRows[schema.key] = canonicalRows;
    } catch (error) {
      if (
        error instanceof SchemaError &&
        error.diagnostic.category === "unsupported_version"
      )
        throw error;
      const schemaDiagnostic =
        error instanceof SchemaError ? error.diagnostic : null;
      const category =
        schemaDiagnostic?.category ??
        (error instanceof Error &&
        ["formula_error", "duplicate_id", "invalid_row"].includes(error.message)
          ? error.message
          : "invalid_row");
      fail(schema.key, schema.name, schemaDiagnostic?.field ?? null, category);
    }
  }
  const snapshot = result as unknown as FinancialSnapshot;
  validatePartialSnapshot(
    snapshot,
    rawRows,
    unavailable,
    (key, field, category) => {
      const schema = sheetSchemas.find((item) => item.key === key)!;
      fail(key, schema.name, field, category);
    },
  );
  snapshot.availability = { unavailable, diagnostics };
  if (!unavailable.length)
    snapshot.diagnostics = diagnoseSpecialReferences(snapshot);
  return snapshot;
}
