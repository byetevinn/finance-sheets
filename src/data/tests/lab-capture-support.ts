import { captureFromSheetsApi } from "../lab/lab-capture-api";
import { CaptureError } from "../lab/lab-capture";
import type { SheetStructure, StructureManifest } from "../lab/lab-manifest";
import { compareStructure } from "../lab/lab-compare";

/** Apoio dos testes de captura: monta respostas sintéticas de `spreadsheets.get`. */
export type Cell = Record<string, unknown>;
export type Block = { r0: number; c0: number; rows: number; cols: number };
export const SECRET = "VALOR-REAL-123";
export const meta = (n: number) =>
  Array.from({ length: n }, () => ({ pixelSize: 21 }));
export const list = (...v: string[]) => ({
  condition: {
    type: "ONE_OF_LIST",
    values: v.map((userEnteredValue) => ({ userEnteredValue })),
  },
});
export const greater = (n: string, strict = false) => ({
  condition: { type: "NUMBER_GREATER", values: [{ userEnteredValue: n }] },
  ...(strict ? { strict: true } : {}),
});
export const head = (...h: string[]): Cell[] =>
  h.map((stringValue) => ({ userEnteredValue: { stringValue } }));
/** Resposta de UMA aba. `rows[i]` = células da linha i+1 (0 = cabeçalho); `blocks` padrão = grade inteira. */
export function sheet(
  title: string,
  size: [number, number],
  rows: Record<number, Cell[]>,
  blocks: Block[] = [{ r0: 0, c0: 0, rows: size[0], cols: size[1] }],
  extra: Record<string, unknown> = {},
) {
  return {
    properties: {
      locale: "pt_BR",
      timeZone: "America/Sao_Paulo",
      title: "Real",
    },
    sheets: [
      {
        properties: {
          title,
          sheetType: "GRID",
          gridProperties: { rowCount: size[0], columnCount: size[1] },
        },
        data: blocks.map((b) => ({
          startRow: b.r0,
          startColumn: b.c0,
          rowMetadata: meta(b.rows),
          columnMetadata: meta(b.cols),
          rowData: Array.from({ length: b.rows }, (_, i) => ({
            values: rows[b.r0 + i]
              ? rows[b.r0 + i].slice(b.c0, b.c0 + b.cols)
              : [],
          })),
          ...extra,
        })),
      },
    ],
  };
}
export const code = (fn: () => unknown) => {
  try {
    fn();
    return "ok";
  } catch (e) {
    return e instanceof CaptureError ? e.code : String(e);
  }
};
export const capture = (p: unknown, label = "sandbox-ficticia-1") =>
  captureFromSheetsApi(p, label);
export const sheetOf = (m: StructureManifest, name: string): SheetStructure =>
  m.sheets.find((s) => s.name === name)!;
export const driftsOf = (
  a: StructureManifest,
  b: StructureManifest,
  aspect: string,
) => compareStructure(a, b).drifts.filter((d) => d.aspect === aspect);

// 7 linhas × 4 colunas: A texto, B validação, C fórmula (só linha 2), D formato.
export const FULL = 7;
export const rowsWith = (b: (r: number) => Cell | null) => {
  const out: Record<number, Cell[]> = {
    0: head("ID pessoa", "Nome", "Saldo (auto)", "Valor"),
  };
  for (let r = 1; r < FULL; r++) {
    const v = b(r);
    out[r] = [
      { userEnteredValue: { stringValue: SECRET } },
      v ?? {},
      r === 1 ? { userEnteredValue: { formulaValue: "=SOMA(A:A)" } } : {},
      {
        userEnteredFormat: {
          numberFormat: { type: "NUMBER", pattern: "#,##0.00" },
        },
      },
    ];
  }
  return out;
};
export const pessoas = (
  b: (r: number) => Cell | null = () => ({ dataValidation: list("A", "B") }),
) => capture(sheet("Pessoas", [FULL, 4], rowsWith(b)));
