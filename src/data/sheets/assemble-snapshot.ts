import type { FinancialSnapshot } from "../../domain/financial-snapshot";
import type {
  DiagnosticScope,
  IntegrationDiagnostic,
  SheetKey,
} from "../../domain/availability";
import { sheetSchemas } from "./schema";
import { SchemaError } from "./header-contract";
import { readTable, type ReadIssue, type TableRead } from "./read-table";
import {
  validateRecords,
  validationTable,
  type ValidationTable,
} from "./record-validation";
import { applyTaint, computeTaint } from "./coverage-taint";
import { diagnoseSpecialReferences } from "./special-validation";

import type { SheetReadResult } from "./read-sheet-values";
export type { SheetReadResult } from "./read-sheet-values";

const MAX_LOCATIONS = 10;
const relational = new Set([
  "invalid_reference",
  "dependency_unavailable",
  "relationship_mismatch",
]);

/** Agrupa por aba/campo/categoria; localizações só com linha/coluna comprovadas, nunca valores. */
class Diagnostics {
  readonly list: IntegrationDiagnostic[] = [];
  private readonly groups = new Map<string, IntegrationDiagnostic>();
  sheet(key: SheetKey, sheet: string, field: string | null, category: string) {
    this.list.push({
      sheet,
      field,
      category,
      severity: "error",
      action: "check_sheet",
      scope: "sheet",
      key,
    });
  }
  record(
    key: SheetKey,
    sheet: string,
    issue: ReadIssue,
    scope?: DiagnosticScope,
  ) {
    const kind: DiagnosticScope =
      scope ??
      (issue.scope === "field"
        ? "field"
        : relational.has(issue.category)
          ? "relation"
          : "record");
    const id = [key, issue.field, issue.category, kind].join("|");
    let group = this.groups.get(id);
    if (!group) {
      group = {
        sheet,
        field: issue.field,
        category: issue.category,
        severity: kind === "field" ? "warning" : "error",
        action: "check_sheet",
        scope: kind,
        key,
        count: 0,
        locations: [],
      };
      this.groups.set(id, group);
      this.list.push(group);
    }
    group.count = (group.count ?? 0) + 1;
    if (group.locations!.length < MAX_LOCATIONS)
      group.locations!.push({ row: issue.row, column: issue.column });
  }
}

export function assembleSnapshot(
  inputs: readonly SheetReadResult[],
): FinancialSnapshot {
  const diagnostics = new Diagnostics();
  const unavailable: SheetKey[] = [];
  const tables = new Map<SheetKey, ValidationTable>();
  const reads = new Map<SheetKey, TableRead>();
  const excluded: Partial<Record<SheetKey, number>> = {};
  const fail = (
    key: SheetKey,
    sheet: string,
    field: string | null,
    category: string,
  ) => {
    unavailable.push(key);
    diagnostics.sheet(key, sheet, field, category);
    tables.set(
      key,
      validationTable(key, {
        records: [],
        canonicalRows: [],
        recordRows: [],
        rowNumbers: [],
        columns: {},
        issues: [],
        excludedIds: new Set(),
        unknownExcluded: 0,
        excludedRows: [],
        unreadable: 0,
      }),
    );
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
      const read = readTable(schema, input.rows, { strict: false });
      reads.set(schema.key, read);
      tables.set(schema.key, validationTable(schema.key, read));
      const rowsLost = new Set(
        read.issues.filter((i) => i.scope === "record").map((i) => i.row),
      ).size;
      if (rowsLost) excluded[schema.key] = rowsLost;
    } catch (error) {
      if (
        error instanceof SchemaError &&
        error.diagnostic.category === "unsupported_version"
      )
        throw error;
      const schemaDiagnostic =
        error instanceof SchemaError ? error.diagnostic : null;
      fail(
        schema.key,
        schema.name,
        schemaDiagnostic?.field ?? null,
        schemaDiagnostic?.category ?? "invalid_row",
      );
    }
  }
  for (const [key, read] of reads) {
    const name = sheetSchemas.find((item) => item.key === key)!.name;
    for (const issue of read.issues) diagnostics.record(key, name, issue);
  }
  const cascade = new Map<SheetKey, number>();
  validateRecords(
    tables,
    new Set(unavailable),
    (key, index, field, category) => {
      const read = reads.get(key)!;
      const name = sheetSchemas.find((item) => item.key === key)!.name;
      diagnostics.record(key, name, {
        row: read.rowNumbers[index],
        column: read.columns[field] ?? null,
        field,
        category: category as ReadIssue["category"],
        scope: "record",
      });
      cascade.set(key, (cascade.get(key) ?? 0) + 1);
    },
  );
  const result: Record<string, unknown> = {};
  const incomplete: SheetKey[] = [];
  for (const schema of sheetSchemas) {
    const t = tables.get(schema.key)!;
    result[schema.key] = t.records.filter((_, i) => t.alive[i]);
    const lost = (excluded[schema.key] ?? 0) + (cascade.get(schema.key) ?? 0);
    if (lost) {
      excluded[schema.key] = lost;
      incomplete.push(schema.key);
    }
  }
  const taint = computeTaint(tables, reads);
  applyTaint(result as never, taint);
  const snapshot = result as unknown as FinancialSnapshot;
  // Saudável mantém o formato anterior (sem chaves de cobertura vazias).
  snapshot.availability = {
    unavailable,
    ...(incomplete.length ? { incomplete, excluded } : {}),
    ...(Object.keys(taint).length ? { uncertain: taint } : {}),
    diagnostics: diagnostics.list,
  };
  if (!unavailable.length && !incomplete.length)
    snapshot.diagnostics = diagnoseSpecialReferences(snapshot);
  return snapshot;
}
