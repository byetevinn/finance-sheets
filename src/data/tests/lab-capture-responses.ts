import {
  autoColumns,
  columnIndex,
  type FormulaSpec,
  type SheetStructure,
  type StructureManifest,
} from "../lab/lab-manifest";
import { buildSyntheticStructure } from "../lab/lab-synthetic-structure";

/**
 * Converte a estrutura sintética numa resposta `spreadsheets.get` por aba (como o Google a
 * devolveria com a máscara do procedimento) para provar o caminho completo
 * resposta → captura → comparação, sem Google real.
 */
type Cell = Record<string, unknown>;
const meta = (n: number) =>
  Array.from({ length: n }, () => ({ pixelSize: 21 }));
export function responses(
  structure: StructureManifest,
  keep: (rows: number) => boolean = () => true,
) {
  return structure.sheets.map((sheet) => {
    const { rows, columns } = sheet.grid!;
    const table: Cell[][] = Array.from({ length: rows }, () => []);
    const put = (r: number, c: number, patch: Cell) => {
      const row = table[r];
      while (row.length <= c) row.push({});
      Object.assign(row[c], patch);
    };
    const header = [
      ...(sheet.headers ?? []),
      ...(sheet.auxiliary ?? []).flatMap((a) => a.headers),
    ];
    header.forEach((text, c) =>
      put(0, c, { userEnteredValue: { stringValue: text } }),
    );
    const span = (range?: string | null) => {
      const [a, b] = range!.split(":").map(Number);
      return Array.from({ length: b - a + 1 }, (_, i) => a - 1 + i);
    };
    for (const f of sheet.formulas ?? [])
      for (const r of span(f.range))
        put(r, columnIndex(f.column), {
          userEnteredValue: { formulaValue: f.formula },
        });
    for (const v of sheet.validations ?? [])
      for (const r of span(v.range))
        put(r, columnIndex(v.column), {
          dataValidation: {
            condition: {
              type: v.condition,
              values: v.values.map((userEnteredValue) => ({
                userEnteredValue,
              })),
            },
            strict: v.strict,
            showCustomUi: v.showCustomUi,
          },
        });
    for (const f of sheet.formats ?? [])
      for (const r of span(f.range))
        put(r, columnIndex(f.column), {
          userEnteredFormat: {
            numberFormat: { type: f.type, pattern: f.pattern },
          },
        });
    const kept = keep(rows) ? rows : 2;
    return {
      properties: { locale: structure.locale, timeZone: structure.timeZone },
      sheets: [
        {
          properties: {
            title: sheet.name,
            sheetType: "GRID",
            gridProperties: { rowCount: rows, columnCount: columns },
          },
          data: [
            {
              startRow: 0,
              startColumn: 0,
              rowMetadata: meta(kept),
              columnMetadata: meta(columns),
              rowData: table.slice(0, kept).map((values) => ({ values })),
            },
          ],
        },
      ],
    };
  });
}

/** Mesma estrutura com 300 linhas de grade (custo baixo; a lógica de intervalos é idêntica). */
export function shrink(full: StructureManifest): StructureManifest {
  const text = JSON.stringify(full)
    .replaceAll('"2:5000"', '"2:300"')
    .replaceAll('"rows":5000', '"rows":300');
  return JSON.parse(text) as StructureManifest;
}

/** Escala real observada: grade 1500 linhas, 17 abas, fórmula por linha em TODAS as colunas automáticas. */
export const ROWS = 1500;
export function scaled(rows = ROWS): StructureManifest {
  const text = JSON.stringify(buildSyntheticStructure())
    .replaceAll('"2:5000"', `"2:${rows}"`)
    .replaceAll('"rows":5000', `"rows":${rows}`);
  const base = JSON.parse(text) as StructureManifest;
  return {
    ...base,
    sheets: base.sheets.map((sheet): SheetStructure => {
      if (!sheet.headers) return sheet;
      const perRow: FormulaSpec[] = autoColumns(sheet.headers).flatMap(
        (column) =>
          Array.from({ length: rows - 1 }, (_, i) => ({
            column,
            formula: `=SINTETICO(${sheet.name}!${column}${i + 2})`,
            range: `${i + 2}:${i + 2}`,
          })),
      );
      return { ...sheet, formulas: perRow };
    }),
  };
}
