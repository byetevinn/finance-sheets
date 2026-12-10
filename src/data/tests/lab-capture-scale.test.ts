import { describe, expect, it } from "vitest";
import { captureFromSheetsApi } from "../lab/lab-capture-api";
import {
  CAPTURE_LIMITS,
  CaptureError,
  parseStructureCapture,
  parseStructureCaptureText,
  serializeStructure,
} from "../lab/lab-capture";
import { compareStructure } from "../lab/lab-compare";
import {
  autoColumns,
  type FormulaSpec,
  type SheetStructure,
  type StructureManifest,
} from "../lab/lab-manifest";
import { buildRestorePlan } from "../lab/lab-reset-plan";
import { buildSyntheticStructure } from "../lab/lab-synthetic-structure";
import { responses } from "./lab-capture-responses";

/** Escala real observada: grade 1500 linhas, 17 abas, fórmula por linha em TODAS as colunas automáticas. */
const ROWS = 1500;
type Raw = ReturnType<typeof responses>[number];
function scaled(rows = ROWS): StructureManifest {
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
const expected = scaled();
const formulaCount = (m: StructureManifest) =>
  m.sheets.reduce((n, s) => n + (s.formulas?.length ?? 0), 0);
/** Remove rowMetadata/columnMetadata: o que o conector real devolveu (só rowData/startRow/startColumn). */
const bare = (raws: Raw[]): Raw[] =>
  JSON.parse(JSON.stringify(raws), (key, value) =>
    key === "rowMetadata" || key === "columnMetadata" ? undefined : value,
  );
const heavy = expected.sheets.find((s) => (s.formulas?.length ?? 0) > 256)!;
/** Só a aba pesada: as variações de cobertura não precisam repetir as 17 abas. */
const onlyHeavy = (raws: Raw[]) =>
  raws.filter((r) => r.sheets[0].properties.title === heavy.name);
const WHOLE = { wholeSheet: true, trailingEmptyRows: false };
const codeOf = (fn: () => unknown) => {
  try {
    fn();
  } catch (error) {
    return (error as CaptureError).code;
  }
  return "no_error";
};

describe("captura em escala real: fórmulas por linha (#162/F11)", () => {
  const raws = responses(expected);
  it("17 abas × 1500 linhas, fórmulas distintas por linha em várias colunas: captura completa e exata, em tempo linear", () => {
    expect(formulaCount(expected)).toBeGreaterThan(CAPTURE_LIMITS.rules / 16);
    expect(
      expected.sheets.some(
        (s) =>
          (s.formulas?.length ?? 0) > 256 &&
          new Set(s.formulas!.map((f) => f.column)).size > 1,
      ),
    ).toBe(true);
    const start = performance.now();
    const observed = captureFromSheetsApi(raws, "sandbox-ficticia-1");
    const report = compareStructure(expected, observed);
    const roundTrip = parseStructureCaptureText(serializeStructure(observed));
    expect(performance.now() - start).toBeLessThan(15000);
    expect(report.drifts).toEqual([]);
    expect(report.notVerified).toEqual([]);
    expect(report).toMatchObject({ equivalent: true, resetReady: true });
    expect(formulaCount(observed)).toBe(formulaCount(expected));
    expect(compareStructure(expected, roundTrip).equivalent).toBe(true);
    expect(buildRestorePlan(expected, observed)).toEqual({
      steps: [],
      unrestorable: [],
    });
  });
  it("alteração numa linha intermediária de uma coluna é detectada só nela", () => {
    const sheet = expected.sheets.find((s) => (s.formulas?.length ?? 0) > 256)!;
    const column = sheet.formulas![0].column;
    const changed = {
      ...expected,
      sheets: expected.sheets.map((s) =>
        s.name === sheet.name
          ? {
              ...s,
              formulas: s.formulas!.map((f) =>
                f.column === column && f.range === "700:700"
                  ? { ...f, formula: "=SINTETICO(ALTERADO)" }
                  : f,
              ),
            }
          : s,
      ),
    };
    const observed = captureFromSheetsApi(
      responses(changed),
      "sandbox-ficticia-2",
    );
    const drifts = compareStructure(expected, observed).drifts.filter(
      (d) => d.severity === "error",
    );
    expect(drifts).toEqual([
      expect.objectContaining({
        sheet: sheet.name,
        aspect: "formulas",
        code: "rule_changed",
        column,
      }),
    ]);
  });
  it("amostra ou resposta sem metadados continua DESCONHECIDA; nada é inferido sem declaração", () => {
    const sample = captureFromSheetsApi(
      responses(expected, () => false),
      "sandbox-ficticia-1",
    );
    expect(compareStructure(expected, sample).resetReady).toBe(false);
    const semMetadados = captureFromSheetsApi(bare(raws), "sandbox-ficticia-1");
    expect(semMetadados.sheets.every((s) => s.formulas === null)).toBe(true);
    expect(compareStructure(expected, semMetadados).equivalent).toBe(false);
  });
  it("cobertura DECLARADA (sem rowMetadata/columnMetadata): completa só com grade inteira explícita e fica registrada", () => {
    const declared = captureFromSheetsApi(
      bare(raws),
      "sandbox-ficticia-1",
      WHOLE,
    );
    expect(declared.provenance).toEqual({
      kind: "capture",
      label: "sandbox-ficticia-1",
      coverage: "declared",
    });
    const rep = compareStructure(expected, declared);
    expect(rep.drifts.slice(0, 3)).toEqual([]);
    expect(rep.notVerified.slice(0, 3)).toEqual([]);
    expect(rep.equivalent).toBe(true);
    // O registro sobrevive à serialização e o formato continua estrito.
    const again = parseStructureCaptureText(serializeStructure(declared));
    expect(again.provenance).toEqual(declared.provenance);
    // Linha 2..N ausente (truncamento) NÃO é completa sem a 2ª declaração; com ela, a perda aparece como divergência.
    const cut = (keep: number) =>
      bare(onlyHeavy(raws)).map((r) => ({
        ...r,
        sheets: r.sheets.map((s) => ({
          ...s,
          data: s.data.map((d) => ({
            ...d,
            rowData: d.rowData.slice(0, keep),
          })),
        })),
      }));
    const truncated = captureFromSheetsApi(
      cut(1400),
      "sandbox-ficticia-1",
      WHOLE,
    );
    expect(
      truncated.sheets
        .filter((s) => s.operational && s.formulas !== null)
        .map((s) => s.name),
    ).toEqual([]);
    const trailing = captureFromSheetsApi(cut(1400), "sandbox-ficticia-1", {
      wholeSheet: true,
      trailingEmptyRows: true,
    });
    const report = compareStructure(expected, trailing);
    expect(report.equivalent).toBe(false);
    expect(
      report.drifts.some(
        (d) => d.aspect === "formulas" && d.severity === "error",
      ),
    ).toBe(true);
  });
  it("bloco deslocado, amostra de 2 linhas e metadados inconsistentes nunca viram cobertura declarada", () => {
    const edit = (patch: (d: Record<string, unknown>) => void) =>
      bare(onlyHeavy(raws)).map((r) => {
        const copy = structuredClone(r) as Raw;
        for (const s of copy.sheets) for (const d of s.data) patch(d);
        return copy;
      });
    const shifted = edit((d) => {
      (d as { startRow: number }).startRow = 1;
    });
    const two = edit((d) => {
      (d as { rowData: unknown[] }).rowData = (
        d as { rowData: unknown[] }
      ).rowData.slice(0, 2);
    });
    const inconsistent = bare(onlyHeavy(raws)).map((r) => {
      const copy = structuredClone(r) as Raw;
      for (const s of copy.sheets)
        for (const d of s.data)
          (d as Record<string, unknown>).rowMetadata = [{ pixelSize: 21 }];
      return copy;
    });
    for (const input of [shifted, two, inconsistent])
      expect(
        captureFromSheetsApi(input, "x-1", WHOLE).sheets.every(
          (s) => s.formulas === null,
        ),
      ).toBe(true);
  });
  it("limites #81: acima do teto por aba/total ou cobertura desconhecida é rejeitado; excesso na captura bruta fica desconhecido", () => {
    const over = structuredClone(expected) as unknown as {
      sheets: SheetStructure[];
    };
    const target = over.sheets.find((s) => s.formulas?.length)!;
    (target as unknown as { formulas: FormulaSpec[] }).formulas = Array.from(
      { length: CAPTURE_LIMITS.rules + 1 },
      (_, i) => ({ column: "A", formula: "=1", range: `${i + 2}:${i + 2}` }),
    );
    expect(
      codeOf(() =>
        parseStructureCapture({
          ...over,
          provenance: { kind: "capture", label: "x-1" },
        }),
      ),
    ).toBe("formulas");
    expect(
      codeOf(() =>
        parseStructureCapture({
          ...expected,
          provenance: { kind: "capture", label: "x-1", coverage: "inventada" },
        }),
      ),
    ).toBe("coverage");
    expect(CAPTURE_LIMITS.totalRules).toBeGreaterThan(formulaCount(expected));
  });
  it("conjunto grande de regras por coluna (10.000 linhas) é comparado sem custo quadrático", () => {
    const sheet = expected.sheets.find((s) => s.formulas?.length)!;
    const big: FormulaSpec[] = Array.from({ length: 60000 }, (_, i) => ({
      column: i % 2 ? "A" : "B",
      formula: `=${i}`,
      range: `${i + 2}:${i + 2}`,
    }));
    const a = { ...expected, sheets: [{ ...sheet, formulas: big }] };
    const b = { ...a, provenance: { kind: "capture" as const, label: "y-1" } };
    const start = performance.now();
    const report = compareStructure(a, b);
    expect(performance.now() - start).toBeLessThan(3000);
    expect(report.drifts.filter((d) => d.severity === "error")).toEqual([]);
  });
});
