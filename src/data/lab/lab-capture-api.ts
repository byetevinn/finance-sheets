import { CaptureError, parseStructureCapture } from "./lab-capture";
import { columnLetter, type StructureManifest } from "./lab-manifest";
import { entityContracts } from "../sheets/contract";

/**
 * Sanitização da resposta de `spreadsheets.get` (executada pelo operador na sandbox sintética,
 * fora da CI) para o formato de captura (#162/F6). Procedimento exato em docs/data/laboratorio-sheets.md:
 * `includeGridData=true`, `ranges` = linha 1, linha 2 e última linha de cada aba, `fields` mínimos.
 * A função descarta TODO valor de célula: só retém cabeçalhos (linha 1), texto de fórmulas,
 * listas de validação, formatos e dimensões. Intervalo da regra = linhas 2..última quando a
 * regra aparece na linha 2 e na última (amostragem; linhas intermediárias não são verificadas),
 * ou `2:2` quando só na linha 2 (ex.: ARRAYFORMULA).
 */
type Raw = Record<string, unknown>;
const rec = (value: unknown): Raw =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Raw)
    : {};
const arr = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);
const bad = (code: string): never => {
  throw new CaptureError(code);
};

type Sampled = {
  headers: string[] | null;
  first: Map<number, Raw>;
  last: Map<number, Raw>;
};
function sample(sheet: Raw, rowCount: number): Sampled {
  const out: Sampled = { headers: null, first: new Map(), last: new Map() };
  for (const block of arr(sheet.data)) {
    const data = rec(block);
    const start = typeof data.startRow === "number" ? data.startRow : 0;
    const startColumn =
      typeof data.startColumn === "number" ? data.startColumn : 0;
    arr(data.rowData).forEach((row, offset) => {
      const index = start + offset;
      const cells = arr(rec(row).values);
      if (index === 0)
        out.headers = cells.map((cell) => {
          const value = rec(cell);
          const header =
            rec(value.userEnteredValue).stringValue ??
            value.formattedValue ??
            "";
          return typeof header === "string" ? header : "";
        });
      const target =
        index === 1
          ? out.first
          : index === rowCount - 1 && index > 1
            ? out.last
            : null;
      if (target)
        cells.forEach((cell, c) => target.set(startColumn + c, rec(cell)));
    });
  }
  return out;
}

export function captureFromSheetsApi(
  payload: unknown,
  label: string,
): StructureManifest {
  const root = rec(payload);
  const sheets = arr(root.sheets).map((entry) => {
    const sheet = rec(entry);
    const properties = rec(sheet.properties);
    const title = properties.title;
    if (typeof title !== "string" || properties.sheetType !== "GRID")
      return bad("sheet");
    const grid = rec(properties.gridProperties);
    const rows = grid.rowCount;
    const columns = grid.columnCount;
    if (
      !Number.isSafeInteger(rows) ||
      !Number.isSafeInteger(columns) ||
      (rows as number) < 1 ||
      (columns as number) < 1
    )
      return bad("grid");
    const { headers, first, last } = sample(sheet, rows as number);
    const formulas: unknown[] = [];
    const validations: unknown[] = [];
    const formats: unknown[] = [];
    const rangeOf = (c: number, pick: (cell: Raw) => unknown) =>
      pick(last.get(c) ?? {}) ? `2:${rows}` : "2:2";
    for (const [c, cell] of first) {
      const formula = rec(cell.userEnteredValue).formulaValue;
      const col = columnLetter(c);
      if (typeof formula === "string")
        formulas.push({
          column: col,
          formula,
          range: rangeOf(c, (x) => rec(x.userEnteredValue).formulaValue),
        });
      const condition = rec(rec(cell.dataValidation).condition);
      if (condition.type)
        validations.push({
          column: col,
          values:
            condition.type === "ONE_OF_LIST"
              ? arr(condition.values).map((v) =>
                  String(rec(v).userEnteredValue ?? ""),
                )
              : [`<${String(condition.type)}>`],
          range: rangeOf(c, (x) => rec(x.dataValidation).condition),
        });
      const format = rec(rec(cell.userEnteredFormat).numberFormat);
      if (format.type)
        formats.push({
          column: col,
          type: String(format.type),
          pattern: typeof format.pattern === "string" ? format.pattern : null,
          range: rangeOf(
            c,
            (x) => rec(rec(x.userEnteredFormat).numberFormat).type,
          ),
        });
    }
    const operational = entityContracts.some((e) => e.name === title);
    return {
      name: title,
      operational,
      headers: operational ? headers : null,
      end: null,
      grid: { rows, columns },
      formulas,
      validations,
      formats,
      auxiliary: null,
    };
  });
  const properties = rec(root.properties);
  const manifest = parseStructureCapture({
    version: 2,
    provenance: { kind: "capture", label },
    locale: typeof properties.locale === "string" ? properties.locale : null,
    timeZone:
      typeof properties.timeZone === "string" ? properties.timeZone : null,
    sheets,
  });
  return manifest;
}
