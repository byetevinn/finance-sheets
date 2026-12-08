import type { FinancialSnapshot } from "../domain/financial-snapshot";
import type { DataSource } from "./data-source";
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
      if (!options.spreadsheetId) throw new Error("Spreadsheet ID is required");
      const token = await options.getAccessToken();
      const query = new URLSearchParams({
        valueRenderOption: "UNFORMATTED_VALUE",
        dateTimeRenderOption: "SERIAL_NUMBER",
      });
      for (const sheet of sheetSchemas)
        query.append("ranges", `'${sheet.name.replaceAll("'", "''")}'!1:1500`);
      const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(options.spreadsheetId)}/values:batchGet?${query}`;
      let response: Response | undefined;
      for (let attempt = 0; attempt < 3; attempt++) {
        response = await fetch(url, {
          headers: { Authorization: `Bearer ${token}` },
          cache: "no-store",
        });
        if (
          response.ok ||
          ![429, 500, 502, 503, 504].includes(response.status) ||
          attempt === 2
        )
          break;
        await new Promise((resolve) => setTimeout(resolve, 250 * 2 ** attempt));
      }
      if (!response?.ok)
        throw new Error(
          `Sheets request failed (${response?.status ?? "network"})`,
        );
      const payload: unknown = await response.json();
      if (
        !payload ||
        typeof payload !== "object" ||
        !("valueRanges" in payload) ||
        !Array.isArray(payload.valueRanges) ||
        payload.valueRanges.length !== sheetSchemas.length
      )
        throw new Error("Incompatible Sheets response");
      const valueRanges = payload.valueRanges;
      const result: Record<string, unknown> = {};
      const rawRows: Record<string, unknown[][]> = {};
      sheetSchemas.forEach((schema, index) => {
        const range: unknown = valueRanges[index];
        if (
          !range ||
          typeof range !== "object" ||
          !("values" in range) ||
          !Array.isArray(range.values) ||
          !Array.isArray(range.values[0])
        )
          throw new SchemaError({
            sheet: schema.name,
            field: null,
            category: "missing_header",
          });
        const rows: unknown[][] = range.values;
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
