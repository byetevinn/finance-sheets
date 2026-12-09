import { entityContracts } from "../sheets/contract";
import { READ_LIMITS } from "../sheets/read-sheet-values";
import {
  autoColumns,
  buildStructureManifest,
  columnLetter,
  type SheetStructure,
  type StructureManifest,
} from "./lab-manifest";

/**
 * Estrutura FICTÍCIA completa para o laboratório local (mock em memória). NÃO é a estrutura da
 * planilha real nem evidência de paridade com o Google: as fórmulas são marcadores sintéticos
 * (`=SINTETICO(...)`). Serve para exercitar reset, preflight e comparação sem Google. A estrutura
 * real só entra por captura sanitizada comprovada (lab-capture.ts) e substitui esta.
 */
export const SYNTHETIC_LABEL = "sintetico-local";
const DATA_ROWS = `2:${READ_LIMITS.rows}`;

export function buildSyntheticStructure(): StructureManifest {
  const base = buildStructureManifest();
  const sheets = base.sheets.map((sheet): SheetStructure => {
    const contract = entityContracts.find((c) => c.key === sheet.key);
    if (!contract || !sheet.headers) {
      return {
        ...sheet,
        grid: { rows: 1000, columns: 26 },
        formulas: [],
        validations: [],
        formats: [],
        auxiliary: [],
      };
    }
    const auxiliary = sheet.auxiliary ?? [];
    const auxColumns = auxiliary.reduce((n, a) => n + a.headers.length, 0);
    const formulas = [
      ...(sheet.formulas ?? []).map((f) => ({ ...f, range: f.range ?? "2:2" })),
      ...autoColumns(sheet.headers)
        .filter(
          (column) => !(sheet.formulas ?? []).some((f) => f.column === column),
        )
        .map((column) => ({
          column,
          formula: `=SINTETICO(${sheet.name}!${column})`,
          range: "2:2",
        })),
    ];
    return {
      ...sheet,
      grid: {
        rows: READ_LIMITS.rows,
        columns: sheet.headers.length + auxColumns,
      },
      formulas,
      validations: (sheet.validations ?? []).map((v) => ({
        ...v,
        range: DATA_ROWS,
      })),
      formats: contract.fields
        .filter((spec) => spec.type === "cents")
        .map((spec) => ({
          column: columnLetter(spec.column),
          type: "NUMBER",
          pattern: "#,##0.00",
          range: DATA_ROWS,
        })),
      auxiliary,
    };
  });
  return {
    ...base,
    provenance: { kind: "capture", label: SYNTHETIC_LABEL },
    sheets,
  };
}
