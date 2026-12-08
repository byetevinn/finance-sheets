import type { DataSource } from "./data-source";
import { sheetSchemas } from "./sheets/schema";
import { assembleSnapshot } from "./sheets/assemble-snapshot";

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
      return assembleSnapshot(
        sheetSchemas.map((schema, index) => {
          const range: unknown = valueRanges[index];
          const values =
            range && typeof range === "object" && "values" in range
              ? range.values
              : undefined;
          return Array.isArray(values)
            ? {
                key: schema.key,
                sheet: schema.name,
                rows: values,
                ok: true as const,
              }
            : {
                key: schema.key,
                sheet: schema.name,
                ok: false as const,
                diagnostic: {
                  sheet: schema.name,
                  field: null,
                  category: "missing_header",
                },
              };
        }),
      );
    },
  };
}
