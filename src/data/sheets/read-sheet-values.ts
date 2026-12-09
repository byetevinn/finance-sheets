import { sheetSchemas } from "./schema";
import { readJson, SheetsReadError } from "./read-sheet-http";

export type SheetReadDiagnostic = {
  sheet: string;
  field: string | null;
  category: string;
};
export type SheetReadResult =
  | { key: string; sheet: string; rows: unknown[][]; ok: true }
  | { key: string; sheet: string; ok: false; diagnostic: SheetReadDiagnostic };
export type SheetReadOptions = {
  spreadsheetId: string;
  getAccessToken: () => Promise<string>;
};
export const READ_LIMITS = {
  rows: 10000,
  columns: 256,
  cells: 2000000,
  bytes: 8 * 1024 * 1024,
} as const;
type Grid = { key: string; sheet: string; rows: number; columns: number };

function failure(
  key: string,
  sheet: string,
  category: string,
): SheetReadResult {
  return {
    key,
    sheet,
    ok: false,
    diagnostic: { sheet, field: null, category },
  };
}
function record(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;
}
function metadata(payload: unknown): (Grid | SheetReadResult)[] {
  const sheets = record(payload)?.sheets;
  if (!Array.isArray(sheets))
    throw new SheetsReadError("Invalid Sheets metadata");
  return sheetSchemas.map(({ key, name: sheet }) => {
    const matches = sheets
      .map((entry) => record(record(entry)?.properties))
      .filter((entry) => entry?.title === sheet);
    if (matches.length !== 1)
      return failure(key, sheet, "missing_or_duplicate_sheet");
    const properties = matches[0];
    const grid = record(properties?.gridProperties);
    const rows = grid?.rowCount;
    const columns = grid?.columnCount;
    if (
      properties?.sheetType !== "GRID" ||
      !Number.isSafeInteger(rows) ||
      !Number.isSafeInteger(columns) ||
      (rows as number) < 1 ||
      (columns as number) < 1
    )
      return failure(key, sheet, "invalid_grid");
    if (
      (rows as number) > READ_LIMITS.rows ||
      (columns as number) > READ_LIMITS.columns
    )
      return failure(key, sheet, "grid_limit_exceeded");
    return { key, sheet, rows: rows as number, columns: columns as number };
  });
}
function isGrid(item: Grid | SheetReadResult): item is Grid {
  return "columns" in item;
}
function columnName(column: number): string {
  let name = "";
  while (column > 0) {
    column--;
    name = String.fromCharCode(65 + (column % 26)) + name;
    column = Math.floor(column / 26);
  }
  return name;
}
function range(grid: Grid): string {
  return `'${grid.sheet.replaceAll("'", "''")}'!A1:${columnName(grid.columns)}${grid.rows}`;
}
function parseRange(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const match =
    /^(?:'((?:[^']|'')*)'|([^!]+))!(\$?A\$?1):(\$?[A-Z]+\$?\d+)$/i.exec(value);
  if (!match) return null;
  return `${(match[1] ?? match[2]).replaceAll("''", "'")}!${match[4].replaceAll("$", "").toUpperCase()}`;
}
function unpack(grid: Grid, value: unknown): SheetReadResult {
  const item = record(value);
  if (
    !item ||
    parseRange(item.range) !==
      `${grid.sheet}!${columnName(grid.columns)}${grid.rows}` ||
    (item.majorDimension !== undefined && item.majorDimension !== "ROWS")
  )
    return failure(grid.key, grid.sheet, "invalid_range");
  const values = item.values === undefined ? [] : item.values;
  if (
    !Array.isArray(values) ||
    values.length > grid.rows ||
    values.some(
      (row) =>
        !Array.isArray(row) ||
        row.length > grid.columns ||
        row.some(
          (cell: unknown) =>
            cell !== null &&
            !["string", "number", "boolean"].includes(typeof cell),
        ),
    )
  )
    return failure(grid.key, grid.sheet, "invalid_values");
  return {
    key: grid.key,
    sheet: grid.sheet,
    ok: true,
    rows: values as unknown[][],
  };
}

export async function readSheetValues(
  options: SheetReadOptions,
): Promise<SheetReadResult[]> {
  if (!options.spreadsheetId)
    throw new SheetsReadError("Spreadsheet ID is required");
  const token = await options.getAccessToken();
  const base = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(options.spreadsheetId)}`;
  const metaUrl = `${base}?${new URLSearchParams({ fields: "sheets(properties(title,sheetType,gridProperties(rowCount,columnCount)))" })}`;
  const initial = metadata(await readJson(metaUrl, token, READ_LIMITS.bytes));
  const grids = initial.filter(isGrid);
  if (
    grids.reduce((sum, grid) => sum + grid.rows * grid.columns, 0) >
    READ_LIMITS.cells
  )
    return initial.map((item) =>
      isGrid(item)
        ? failure(item.key, item.sheet, "cell_limit_exceeded")
        : item,
    );
  if (!grids.length) return initial as SheetReadResult[];
  const query = new URLSearchParams({
    valueRenderOption: "UNFORMATTED_VALUE",
    dateTimeRenderOption: "SERIAL_NUMBER",
    majorDimension: "ROWS",
  });
  for (const grid of grids) query.append("ranges", range(grid));
  const payload = record(
    await readJson(
      `${base}/values:batchGet?${query}`,
      token,
      READ_LIMITS.bytes,
    ),
  );
  if (
    payload?.spreadsheetId !== options.spreadsheetId ||
    !Array.isArray(payload?.valueRanges) ||
    payload.valueRanges.length !== grids.length
  )
    throw new SheetsReadError("Incompatible Sheets response");
  const values = payload.valueRanges;
  const after = metadata(await readJson(metaUrl, token, READ_LIMITS.bytes));
  if (JSON.stringify(initial) !== JSON.stringify(after))
    throw new SheetsReadError("Sheets grid changed during read");
  let index = 0;
  return initial.map((item) =>
    isGrid(item) ? unpack(item, values[index++]) : item,
  );
}
