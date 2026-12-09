import template from "./fixtures/template-sintetico.json";
import type { FinancialSnapshot } from "../domain/financial-snapshot";
import type { DataSource } from "./data-source";
import { readTable } from "./sheets/read-table";
import { diagnoseSpecialReferences } from "./sheets/special-validation";
import { sheetSchemas } from "./sheets/schema";
import { validateRawGroups, validateSnapshot } from "./sheets/validation";

/**
 * Mesma leitura (`readTable`) e mesmas validações do caminho de produção; diferença de política
 * documentada: a fixture falha por inteiro (lança) em vez de isolar a aba.
 */
export function snapshotFromTables(
  sheets: Record<string, unknown[][]>,
): FinancialSnapshot {
  const result: Record<string, unknown> = {};
  const rawRows: Record<string, unknown[][]> = {};
  for (const schema of sheetSchemas) {
    const table = readTable(schema, sheets[schema.name]);
    result[schema.key] = table.records;
    rawRows[schema.key] = table.canonicalRows;
  }
  const snapshot = result as unknown as FinancialSnapshot;
  validateSnapshot(snapshot);
  validateRawGroups(rawRows, snapshot);
  snapshot.diagnostics = diagnoseSpecialReferences(snapshot);
  return snapshot;
}

export const fixtureDataSource: DataSource = {
  async getSnapshot() {
    return snapshotFromTables(template.sheets as Record<string, unknown[][]>);
  },
};
