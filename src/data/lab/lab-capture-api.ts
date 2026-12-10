import { entityContracts } from "../sheets/contract";
import {
  CaptureError,
  CAPTURE_LIMITS,
  parseStructureCapture,
} from "./lab-capture";
import {
  addBlocks,
  arr,
  covers,
  newGrid,
  rec,
  type CoverageDeclaration,
  type ObservedGrid,
  type Raw,
} from "./lab-capture-grid";
import {
  columnLetter,
  PRESENTATION_SHEETS,
  type AuxiliaryArea,
  type FormatSpec,
  type FormulaSpec,
  type StructureManifest,
  type ValidationSpec,
} from "./lab-manifest";

/**
 * Sanitização de respostas de `spreadsheets.get` (executada pelo operador na sandbox sintética,
 * fora da CI) para o formato de captura (#162/F8). Procedimento em docs/data/laboratorio-sheets.md.
 * Retém SÓ metadados: cabeçalhos, texto de fórmulas, condição/operandos/opções das validações,
 * formatos numéricos, dimensões; descarta todo valor de célula. Uma requisição por aba
 * (`ranges` = nome da aba = grade inteira), várias respostas combináveis. Regras são lidas linha a
 * linha em 2..última e agrupadas em intervalos exatos; sem cobertura PROVADA da grade inteira
 * (lab-capture-grid.ts) as regras ficam desconhecidas (`null`), nunca vazias. A linha 1 é o
 * cabeçalho e não é varrida em busca de regras.
 */
export const CAPTURE_FIELDS =
  "properties(locale,timeZone),sheets(properties(title,sheetType,gridProperties(rowCount,columnCount))," +
  "data(startRow,startColumn,rowMetadata(pixelSize),columnMetadata(pixelSize)," +
  "rowData(values(userEnteredValue(stringValue,formulaValue),userEnteredFormat(numberFormat),dataValidation))))";

const bad = (code: string): never => {
  throw new CaptureError(code);
};

/** Requisições (caminho relativo, ID como marcador) que o operador executa, uma por aba. */
export function captureRequests(): { sheet: string; path: string }[] {
  const names = [...entityContracts.map((e) => e.name), ...PRESENTATION_SHEETS];
  return names.map((sheet) => ({
    sheet,
    path:
      `/v4/spreadsheets/{SPREADSHEET_ID}?includeGridData=true` +
      `&ranges=${encodeURIComponent(`'${sheet.replaceAll("'", "''")}'`)}` +
      `&fields=${encodeURIComponent(CAPTURE_FIELDS)}`,
  }));
}

const signature = (parts: unknown) => JSON.stringify(parts);
type Row = { row: number; sig: string; spec: Raw };

/** Agrupa linhas consecutivas de mesma assinatura em intervalos `a:b` (1-based). */
function runs<T>(rows: Row[], make: (spec: Raw, range: string) => T, out: T[]) {
  rows.sort((a, b) => a.row - b.row);
  let start = 0;
  for (let i = 1; i <= rows.length; i++) {
    const prev = rows[i - 1];
    if (
      i < rows.length &&
      rows[i].row === prev.row + 1 &&
      rows[i].sig === prev.sig
    )
      continue;
    out.push(make(rows[start].spec, `${rows[start].row + 1}:${prev.row + 1}`));
    start = i;
  }
}

function validationOf(
  cell: Raw,
): { sig: string; spec: Raw } | "unsupported" | null {
  const raw = rec(cell.dataValidation);
  if (Object.keys(raw).length === 0) return null;
  const condition = rec(raw.condition);
  if (typeof condition.type !== "string") return "unsupported";
  const operands: string[] = [];
  for (const item of arr(condition.values)) {
    const value = rec(item);
    if (typeof value.userEnteredValue === "string")
      operands.push(value.userEnteredValue);
    else if (typeof value.relativeDate === "string")
      operands.push(`relative:${value.relativeDate}`);
    else return "unsupported";
  }
  const spec = {
    condition: condition.type,
    values: operands,
    strict: raw.strict === true,
    showCustomUi: raw.showCustomUi === true,
  };
  return { sig: signature(spec), spec };
}

type Rules = {
  formulas: FormulaSpec[] | null;
  validations: ValidationSpec[] | null;
  formats: FormatSpec[] | null;
};
function scanRules(grid: ObservedGrid): Rules {
  if (!covers(grid, 1, grid.rows))
    return { formulas: null, validations: null, formats: null };
  const formulas = new Map<number, Row[]>();
  const validations = new Map<number, Row[]>();
  const formats = new Map<number, Row[]>();
  let unsupported = false;
  const push = (map: Map<number, Row[]>, c: number, row: Row) => {
    const list = map.get(c);
    if (list) list.push(row);
    else map.set(c, [row]);
  };
  for (const [key, cell] of grid.cells) {
    const [r, c] = key.split(":").map(Number);
    if (r === 0) continue;
    const formula = rec(cell.userEnteredValue).formulaValue;
    if (typeof formula === "string")
      push(formulas, c, { row: r, sig: formula, spec: { formula } });
    const validation = validationOf(cell);
    if (validation === "unsupported") unsupported = true;
    else if (validation) push(validations, c, { row: r, ...validation });
    const format = rec(rec(cell.userEnteredFormat).numberFormat);
    if (typeof format.type === "string") {
      const spec = {
        type: format.type,
        pattern: typeof format.pattern === "string" ? format.pattern : null,
      };
      push(formats, c, { row: r, sig: signature(spec), spec });
    }
  }
  const collect = <T>(
    map: Map<number, Row[]>,
    make: (spec: Raw, range: string, column: string) => T,
  ): T[] | null => {
    const out: T[] = [];
    for (const [c, rows] of [...map].sort((a, b) => a[0] - b[0]))
      runs(rows, (spec, range) => make(spec, range, columnLetter(c)), out);
    return out.length > CAPTURE_LIMITS.rules ? null : out;
  };
  return {
    formulas: collect(formulas, (s, range, column) => ({
      column,
      formula: s.formula as string,
      range,
    })),
    validations: unsupported
      ? null
      : collect(validations, (s, range, column) => ({
          column,
          condition: s.condition as string,
          values: s.values as string[],
          strict: s.strict as boolean,
          showCustomUi: s.showCustomUi as boolean,
          range,
        })),
    formats: collect(formats, (s, range, column) => ({
      column,
      type: s.type as string,
      pattern: s.pattern as string | null,
      range,
    })),
  };
}

function headersOf(grid: ObservedGrid): string[] | null {
  if (!covers(grid, 0, 1)) return null;
  const out: string[] = [];
  for (let c = 0; c < grid.columns; c++) {
    const value = rec(grid.cells.get(`0:${c}`)).userEnteredValue;
    const text = rec(value).stringValue;
    out.push(typeof text === "string" ? text : "");
  }
  while (out.length && out[out.length - 1] === "") out.pop();
  return out;
}

/** Áreas auxiliares = trechos contíguos de cabeçalhos não vazios após o contrato. */
function auxiliaryOf(headers: string[], width: number): AuxiliaryArea[] {
  const areas: AuxiliaryArea[] = [];
  let from = -1;
  for (let c = width; c <= headers.length; c++) {
    const filled = c < headers.length && headers[c] !== "";
    if (filled && from < 0) from = c;
    if (!filled && from >= 0) {
      areas.push({
        range: `${columnLetter(from)}1:${columnLetter(c - 1)}1`,
        headers: headers.slice(from, c),
      });
      from = -1;
    }
  }
  return areas;
}

export function captureFromSheetsApi(
  input: unknown,
  label: string,
  declaration?: CoverageDeclaration,
): StructureManifest {
  const payloads = Array.isArray(input) ? input : [input];
  const grids = new Map<string, ObservedGrid>();
  const env: { locale: string | null; timeZone: string | null } = {
    locale: null,
    timeZone: null,
  };
  for (const payload of payloads) {
    const root = rec(payload);
    const properties = rec(root.properties);
    for (const key of ["locale", "timeZone"] as const) {
      const value = properties[key];
      if (typeof value !== "string") continue;
      if (env[key] !== null && env[key] !== value)
        bad("conflicting_environment");
      env[key] = value;
    }
    for (const entry of arr(root.sheets)) {
      const sheet = rec(entry);
      const info = rec(sheet.properties);
      if (typeof info.title !== "string" || info.sheetType !== "GRID")
        return bad("sheet");
      const size = rec(info.gridProperties);
      let grid = grids.get(info.title);
      if (!grid) {
        grid = newGrid(size.rowCount, size.columnCount);
        grids.set(info.title, grid);
      } else if (
        grid.rows !== size.rowCount ||
        grid.columns !== size.columnCount
      )
        bad("conflicting_grid");
      addBlocks(grid, sheet.data, declaration);
    }
  }
  const sheets = [...grids].map(([title, grid]) => {
    const contract = entityContracts.find((e) => e.name === title);
    const headers = contract ? headersOf(grid) : null;
    return {
      name: title,
      operational: !!contract,
      headers,
      end: null,
      grid: { rows: grid.rows, columns: grid.columns },
      ...scanRules(grid),
      auxiliary:
        contract && headers
          ? auxiliaryOf(headers, contract.headers.length)
          : null,
    };
  });
  return parseStructureCapture({
    version: 2,
    provenance: {
      kind: "capture",
      label,
      ...([...grids.values()].some((g) => g.declared)
        ? { coverage: "declared" }
        : {}),
    },
    locale: env.locale,
    timeZone: env.timeZone,
    sheets,
  });
}

/** Linhas legíveis do que a captura comprovou e do que ficou desconhecido (por aba e aspecto). */
export function describeCapture(manifest: StructureManifest): string[] {
  const declared =
    manifest.provenance.kind === "capture" &&
    manifest.provenance.coverage === "declared";
  const lines = manifest.sheets.map((sheet) => {
    const unknown = (
      ["headers", "formulas", "validations", "formats", "auxiliary"] as const
    ).filter(
      (aspect) =>
        sheet[aspect] === null &&
        !(
          !sheet.operational &&
          (aspect === "headers" || aspect === "auxiliary")
        ),
    );
    return unknown.length
      ? `${sheet.name}: PARCIAL — desconhecido: ${unknown.join(", ")} (grade não comprovada por inteiro)`
      : `${sheet.name}: completa (${sheet.formulas?.length ?? 0} fórmulas, ${sheet.validations?.length ?? 0} validações, ${sheet.formats?.length ?? 0} formatos)`;
  });
  return declared
    ? [
        "ATENÇÃO: cobertura da grade DECLARADA pelo operador (resposta sem rowMetadata/columnMetadata); não comprovada pela API.",
        ...lines,
      ]
    : lines;
}
