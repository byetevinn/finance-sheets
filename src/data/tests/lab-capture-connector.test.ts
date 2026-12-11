import { describe, expect, it } from "vitest";
import { captureFromSheetsApi, CAPTURE_FIELDS } from "../lab/lab-capture-api";
import {
  CONNECTOR_ENVELOPE,
  normalizeCaptureInputs,
} from "../lab/lab-capture-connector";
import { compareStructure } from "../lab/lab-compare";
import {
  columnLetter,
  type SheetStructure,
  type StructureManifest,
} from "../lab/lab-manifest";
import { responses, scaled } from "./lab-capture-responses";

/**
 * Envelope do conector (#162/F12): `data:[{rowData}]` SEM startRow/startColumn e sem metadados,
 * com o envelope da requisição efetivamente feita. Fixtures sintéticas na escala observada.
 */
type Env = Record<string, unknown>;
const expected = scaled();
const raws = responses(expected);
const envelopeOf = (
  sheet: SheetStructure,
  raw: (typeof raws)[number],
  patch: Env = {},
): Env => ({
  envelope: CONNECTOR_ENVELOPE,
  sheet: sheet.name,
  range: `A1:${columnLetter(sheet.grid!.columns - 1)}${sheet.grid!.rows}`,
  fields: CAPTURE_FIELDS,
  grid: { rows: sheet.grid!.rows, columns: sheet.grid!.columns },
  locale: expected.locale,
  timeZone: expected.timeZone,
  data: [{ rowData: raw.sheets[0].data[0].rowData }],
  ...patch,
});
const all = expected.sheets.map((s, i) => envelopeOf(s, raws[i]));
const heavyIndex = expected.sheets.findIndex(
  (s) => (s.formulas?.length ?? 0) > 256,
);
const heavy = all[heavyIndex];
const presentation = all[expected.sheets.findIndex((s) => !s.operational)];
const WHOLE = { wholeSheet: true, trailingEmptyRows: false };
const BOTH = { wholeSheet: true, trailingEmptyRows: true };
const capture = (
  inputs: Env[],
  declaration = WHOLE,
  declared = declaration.wholeSheet,
): StructureManifest =>
  captureFromSheetsApi(
    normalizeCaptureInputs(inputs, declared),
    "sandbox-ficticia-1",
    declaration,
  );
const code = (fn: () => unknown) => {
  try {
    fn();
  } catch (error) {
    return (error as { code?: string }).code;
  }
  return "no_error";
};
const sheetOf = (m: StructureManifest, i: number) =>
  m.sheets.find((s) => s.name === expected.sheets[i].name)!;

describe("captura do conector: envelope sem offsets zero (#162/F12)", () => {
  it("1500 linhas × 17 abas no formato observado: completa, DECLARADA e equivalente à estrutura esperada", () => {
    expect(JSON.stringify(heavy.data)).not.toMatch(
      /startRow|startColumn|Metadata/,
    );
    const observed = capture(all);
    expect(observed.provenance).toMatchObject({ coverage: "declared" });
    const report = compareStructure(expected, observed);
    expect(report.drifts).toEqual([]);
    expect(report.notVerified).toEqual([]);
    expect(report.equivalent).toBe(true);
  });
  it("sem a declaração do operador (ou só com a 2ª) o envelope é recusado; sem envelope o formato anterior segue igual", () => {
    expect(code(() => capture([heavy], WHOLE, false))).toBe(
      "declaration_required",
    );
    expect(
      sheetOf(
        capture([heavy], { wholeSheet: false, trailingEmptyRows: false }, true),
        heavyIndex,
      ).formulas,
    ).toBeNull();
    const legacy = captureFromSheetsApi(
      normalizeCaptureInputs(raws, false),
      "sandbox-ficticia-1",
    );
    expect(compareStructure(expected, legacy).equivalent).toBe(true);
    expect(legacy.provenance).not.toHaveProperty("coverage");
  });
  it.each([
    ["intervalo parcial", { range: "A1:Z1000" }, "envelope_range_partial"],
    ["intervalo sem A1", { range: "B2:Z1500" }, "envelope_range"],
    [
      "nome divergente no intervalo",
      { range: "'Outra'!A1:Z1500" },
      "envelope_sheet_mismatch",
    ],
    [
      "grade divergente do intervalo",
      { grid: { rows: 1500, columns: 10 } },
      "envelope_range_partial",
    ],
    ["grade inválida", { grid: { rows: 0, columns: 26 } }, "envelope_grid"],
    [
      "máscara diferente da prevista",
      { fields: "sheets(data(rowData))" },
      "envelope_mask",
    ],
    ["versão desconhecida", { envelope: "connector-v2" }, "envelope_version"],
    ["campo desconhecido", { extra: 1 }, "envelope_fields_unknown"],
    ["sem bloco", { data: [] }, "envelope_block"],
    ["sem data", { data: undefined }, "envelope_block"],
    [
      "bloco duplicado",
      { data: [{ rowData: [] }, { rowData: [] }] },
      "envelope_block",
    ],
    [
      "linha inicial não zero",
      { data: [{ startRow: 1, rowData: [] }] },
      "envelope_offset",
    ],
    [
      "coluna inicial não zero",
      { data: [{ startColumn: 2, rowData: [] }] },
      "envelope_offset",
    ],
    ["rowData inválido", { data: [{ rowData: {} }] }, "envelope_rows"],
    [
      "nome sensível",
      { sheet: "https://docs.google.com/x" },
      "sensitive_content",
    ],
  ] as [string, Env, string][])("rejeita %s", (_name, patch, expectedCode) => {
    expect(code(() => capture([{ ...heavy, ...patch }]))).toBe(expectedCode);
  });
  it("aba duplicada entre envelopes é rejeitada", () => {
    expect(code(() => capture([heavy, heavy]))).toBe("envelope_duplicate");
  });
  it("amostra e truncamento: sem a 2ª declaração ficam DESCONHECIDOS; com ela a perda vira divergência", () => {
    const rowData = (heavy.data as { rowData: unknown[] }[])[0].rowData;
    const cut = (n: number) => ({
      ...heavy,
      data: [{ rowData: rowData.slice(0, n) }],
    });
    for (const n of [2, 1400])
      expect(sheetOf(capture([cut(n)]), heavyIndex).formulas).toBeNull();
    const trailing = capture([cut(1400)], BOTH);
    expect(sheetOf(trailing, heavyIndex).formulas).not.toBeNull();
    const report = compareStructure(expected, trailing);
    expect(
      report.drifts.some(
        (d) => d.aspect === "formulas" && d.severity === "error",
      ),
    ).toBe(true);
  });
  it("aba vazia (bloco explícito sem rowData): conhecida-vazia só sob as duas declarações; ausência de bloco nunca", () => {
    const empty = { ...presentation, data: [{}] };
    const unknown = capture([empty]);
    expect(unknown.sheets[0].formulas).toBeNull();
    const known = capture([empty], BOTH);
    expect(known.sheets[0]).toMatchObject({
      formulas: [],
      validations: [],
      formats: [],
    });
    expect(known.provenance).toMatchObject({ coverage: "declared" });
    expect(code(() => capture([{ ...presentation, data: [] }], BOTH))).toBe(
      "envelope_block",
    );
    // Aba operacional vazia: cabeçalhos ausentes aparecem como drift, não como equivalência.
    const operational = envelopeOf(
      expected.sheets[heavyIndex],
      raws[heavyIndex],
      { data: [{}] },
    );
    const report = compareStructure(expected, capture([operational], BOTH));
    expect(
      report.drifts.some(
        (d) => d.aspect === "headers" && d.severity === "error",
      ),
    ).toBe(true);
  });
  it("metadados presentes seguem o caminho provado; inconsistentes não viram declaração", () => {
    const data = (heavy.data as { rowData: unknown[] }[])[0];
    const meta = (n: number) =>
      Array.from({ length: n }, () => ({ pixelSize: 21 }));
    const proven = capture([
      {
        ...heavy,
        data: [
          {
            ...data,
            rowMetadata: meta(1500),
            columnMetadata: meta(expected.sheets[heavyIndex].grid!.columns),
          },
        ],
      },
    ]);
    const sheet = sheetOf(proven, heavyIndex);
    expect(sheet.formulas).not.toBeNull();
    expect(proven.provenance).not.toHaveProperty("coverage");
    const inconsistent = capture([
      {
        ...heavy,
        data: [
          {
            ...data,
            rowMetadata: meta(1),
            columnMetadata: meta(expected.sheets[heavyIndex].grid!.columns),
          },
        ],
      },
    ]);
    expect(sheetOf(inconsistent, heavyIndex).formulas).toBeNull();
  });
});
