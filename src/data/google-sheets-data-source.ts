import type { DataSource } from "./data-source";
import { readSheetValues } from "./sheets/read-sheet-values";
import { assembleSnapshot } from "./sheets/assemble-snapshot";

export function createGoogleSheetsDataSource(options: {
  spreadsheetId: string;
  getAccessToken: () => Promise<string>;
}): DataSource {
  return {
    async getSnapshot() {
      return assembleSnapshot(await readSheetValues(options));
    },
  };
}
