import type { FinancialSnapshot } from "../domain/financial-snapshot";
import type { DataSource } from "./data-source";
import { readSheetValues } from "./sheets/read-sheet-values";
import { sheetSchemas } from "./sheets/schema";
import {
  projectRow,
  resolveHeaders,
  SchemaError,
} from "./sheets/header-contract";
import { diagnoseSpecialReferences } from "./sheets/special-validation";
import { mapRow } from "./sheets/mapping";
import { validateRawGroups, validateSnapshot } from "./sheets/validation";

export function createGoogleSheetsDataSource(options: {
  spreadsheetId: string;
  getAccessToken: () => Promise<string>;
}): DataSource {
  return {
    async getSnapshot() {
      const valueRanges = await readSheetValues(options);
      const result: Record<string, unknown> = {};
      const rawRows: Record<string, unknown[][]> = {};
      valueRanges.forEach((range) => {
        if (!range.ok)
          throw new Error(
            `Sheets read failed: ${range.sheet} (${range.diagnostic.category})`,
          );
        const schema = sheetSchemas.find((item) => item.key === range.key);
        if (!schema || schema.name !== range.sheet)
          throw new Error("Incompatible Sheets response");
        const rows = range.rows;
        if (!Array.isArray(rows[0]))
          throw new SchemaError({
            sheet: schema.name,
            field: null,
            category: "missing_header",
          });
        const resolved = resolveHeaders(schema, rows[0]);
        const canonicalRows: unknown[][] = [];
        rawRows[schema.key] = canonicalRows;
        const records = [];
        for (let rowIndex = 1; rowIndex < rows.length; rowIndex++) {
          const input = rows[rowIndex];
          if (!Array.isArray(input))
            throw new Error(`Invalid row: ${schema.name} ${rowIndex + 1}`);
          const row = projectRow(resolved, input);
          canonicalRows.push(row);
          if (row[0] === "" || row[0] === null || row[0] === undefined)
            continue;
          if (
            row.some(
              (value) =>
                typeof value === "string" &&
                /^#(REF!|DIV\/0!|VALUE!|N\/A|NAME\?|NUM!|ERROR!)/.test(value),
            )
          ) {
            throw new Error(`Formula error: ${schema.name} ${rowIndex + 1}`);
          }
          try {
            records.push(mapRow(schema.key, row));
          } catch (error) {
            throw new Error(`Invalid row: ${schema.name} ${rowIndex + 1}`, {
              cause: error,
            });
          }
        }
        result[schema.key] = records;
      });
      const snapshot = result as unknown as FinancialSnapshot;
      validateSnapshot(snapshot);
      validateRawGroups(rawRows, snapshot);
      snapshot.diagnostics = diagnoseSpecialReferences(snapshot);
      return snapshot;
    },
  };
}
