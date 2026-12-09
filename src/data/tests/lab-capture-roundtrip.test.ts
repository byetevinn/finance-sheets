import { describe, expect, it } from "vitest";
import { captureFromSheetsApi } from "../lab/lab-capture-api";
import { compareStructure } from "../lab/lab-compare";
import { columnIndex, type StructureManifest } from "../lab/lab-manifest";
import { buildSyntheticStructure } from "../lab/lab-synthetic-structure";

/**
 * Converte a estrutura sintética numa resposta `spreadsheets.get` por aba (como o Google a
 * devolveria com a máscara do procedimento) para provar o caminho completo
 * resposta → captura → comparação, sem Google real.
 */
type Cell = Record<string, unknown>;
const meta = (n: number) =>
  Array.from({ length: n }, () => ({ pixelSize: 21 }));
function responses(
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
function shrink(full: StructureManifest): StructureManifest {
  const text = JSON.stringify(full)
    .replaceAll('"2:5000"', '"2:300"')
    .replaceAll('"rows":5000', '"rows":300');
  return JSON.parse(text) as StructureManifest;
}

describe("resposta → captura → comparação, estrutura completa (#162/F8)", () => {
  const expected = shrink(buildSyntheticStructure());
  it("captura integral por aba é equivalente e pronta para reset; nada é inferido", () => {
    const observed = captureFromSheetsApi(
      responses(expected),
      "sandbox-ficticia-1",
    );
    const report = compareStructure(expected, observed);
    expect(report.drifts).toEqual([]);
    expect(report.notVerified).toEqual([]);
    expect(report).toMatchObject({
      independent: true,
      equivalent: true,
      resetReady: true,
    });
  });
  it("captura só da amostra (linhas iniciais) é rejeitada para reset e não declara equivalência", () => {
    const observed = captureFromSheetsApi(
      responses(expected, () => false),
      "sandbox-ficticia-1",
    );
    const report = compareStructure(expected, observed);
    expect(report.resetReady).toBe(false);
    expect(report.equivalent).toBe(false);
    expect(report.notVerified.some((n) => n.operational)).toBe(true);
  });
  it("alteração de operando numa linha intermediária é detectada na captura integral", () => {
    const changed = structuredClone(expected) as unknown as {
      sheets: {
        name: string;
        validations: { range: string; values: string[] }[];
      }[];
    };
    const target = changed.sheets.find((s) => s.validations?.length)!;
    const rule = target.validations[0];
    // Divide a regra: 2..99 com valores normais; 100 com operando alterado; 101.. normal.
    target.validations.splice(
      0,
      1,
      { ...rule, range: "2:99" },
      { ...rule, range: "100:100", values: [...rule.values, "EXTRA"] },
      { ...rule, range: "101:300" },
    );
    const observed = captureFromSheetsApi(
      responses(changed as unknown as StructureManifest),
      "sandbox-ficticia-1",
    );
    const drifts = compareStructure(expected, observed).drifts;
    expect(
      drifts.some(
        (d) => d.aspect === "validations" && d.code !== "rule_duplicate",
      ),
    ).toBe(true);
  });
});
