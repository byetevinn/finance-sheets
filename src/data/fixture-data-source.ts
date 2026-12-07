import template from "./fixtures/template-sintetico.json";
import type { FinancialSnapshot } from "../domain/financial-snapshot";
import type { DataSource } from "./data-source";
import { diagnoseSpecialReferences } from "./sheets/special-validation";
import { mapRow } from "./sheets/mapping";
import { sheetSchemas } from "./sheets/schema";
import { validateSnapshot } from "./sheets/validation";

export const fixtureDataSource: DataSource = {
  async getSnapshot() {
    const sheets = template.sheets as Record<string, unknown[][]>;
    const result: Record<string, unknown> = {};
    for (const schema of sheetSchemas) {
      result[schema.key] = sheets[schema.name]
        .slice(1)
        .filter((row) => row[0])
        .map((row) => mapRow(schema.key, row));
    }
    const snapshot = result as unknown as FinancialSnapshot;
    validateSnapshot(snapshot);
    snapshot.diagnostics = diagnoseSpecialReferences(snapshot);
    return snapshot;
  },
};
