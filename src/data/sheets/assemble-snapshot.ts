import type { FinancialSnapshot } from "../../domain/financial-snapshot";
import type {
  IntegrationDiagnostic,
  SheetKey,
} from "../../domain/availability";
import { sheetSchemas } from "./schema";
import { projectRow, resolveHeaders, SchemaError } from "./header-contract";
import { mapRow } from "./mapping";
import { validatePartialSnapshot } from "./partial-validation";
import { diagnoseSpecialReferences } from "./special-validation";

// Structural contract shared with #81; transport errors are thrown before this function.
export type SheetReadResult =
  | { key: string; sheet: string; rows: unknown[][]; ok: true }
  | {
      key: string;
      sheet: string;
      ok: false;
      diagnostic: { sheet: string; field: string | null; category: string };
    };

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
      fail(schema.key, schema.name, null, "read_failure");
      continue;
    }
    try {
      if (!Array.isArray(input.rows[0]))
        throw new SchemaError({
          sheet: schema.name,
          field: null,
          category: "missing_header",
        });
      const resolved = resolveHeaders(schema, input.rows[0]);
      const records: unknown[] = [];
      const canonicalRows: unknown[][] = [];
      const ids = new Set<string>();
      for (const inputRow of input.rows.slice(1)) {
        if (!Array.isArray(inputRow)) throw new Error("invalid_row");
        const row = projectRow(resolved, inputRow);
        canonicalRows.push(row);
        if (row[0] === "" || row[0] == null) continue;
        if (
          row.some(
            (value) =>
              typeof value === "string" &&
              /^#(REF!|DIV\/0!|VALUE!|N\/A|NAME\?|NUM!|ERROR!)/.test(value),
          )
        )
          throw new Error("formula_error");
        const record = mapRow(schema.key, row);
        if (typeof record.id !== "string") throw new Error("invalid_row");
        if (ids.has(record.id)) throw new Error("duplicate_id");
        ids.add(record.id);
        records.push(record);
      }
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
