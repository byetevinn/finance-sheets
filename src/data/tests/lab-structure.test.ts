import { inputRunsOf } from "../lab/lab-protection";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { compareStructure, type DriftReport } from "../lab/lab-compare";
import {
  autoColumns,
  buildStructureManifest,
  columnIndex,
  columnLetter,
  coverageOf,
  isCompleteCoverage,
  type SheetStructure,
  type StructureManifest,
} from "../lab/lab-manifest";
import { buildSyntheticStructure } from "../lab/lab-synthetic-structure";

const template = (
  JSON.parse(
    readFileSync("src/data/fixtures/template-sintetico.json", "utf8"),
  ) as {
    sheets: Record<string, unknown[][]>;
  }
).sheets;
type Mutable = { -readonly [K in keyof SheetStructure]: SheetStructure[K] };
function capture(base: StructureManifest, label = "cap-a"): StructureManifest {
  const copy = structuredClone(base) as {
    -readonly [K in keyof StructureManifest]: StructureManifest[K];
  };
  copy.provenance = { kind: "capture", label };
  // Uma captura real traz também as colunas auxiliares contíguas na linha 1.
  for (const sheet of copy.sheets as Mutable[])
    if (sheet.headers && sheet.auxiliary)
      sheet.headers = [
        ...sheet.headers,
        ...sheet.auxiliary.flatMap((a) => a.headers),
      ];
  return copy;
}
const sheetOf = (m: StructureManifest, name: string) =>
  m.sheets.find((s) => s.name === name) as Mutable;
const codes = (r: DriftReport) =>
  r.drifts.map(
    (d) =>
      `${d.sheet ?? "-"}:${d.aspect}:${d.code}${d.column ? `@${d.column}` : ""}`,
  );

describe("manifesto estrutural (#162)", () => {
  const documented = buildStructureManifest();
  it("representa 17 abas (14 operacionais), locale e fuso, coerentes com o template sintético", () => {
    expect(documented.sheets).toHaveLength(17);
    expect(documented.sheets.filter((s) => s.operational)).toHaveLength(14);
    expect(documented.locale).toBe("pt_BR");
    expect(documented.timeZone).toBe("America/Sao_Paulo");
    expect(Object.keys(template)).toEqual(documented.sheets.map((s) => s.name));
    expect(columnLetter(0) + columnLetter(25) + columnLetter(26)).toBe("AZAA");
    expect(columnIndex("AA")).toBe(26);
  });
  it("calcula a cobertura real: documentado é parcial, nunca completo", () => {
    const coverage = coverageOf(documented);
    expect(coverage).toMatchObject({
      headers: "complete",
      formulas: "none" === coverage.formulas ? "none" : "partial",
      formats: "none",
      ranges: "none",
      environment: "complete",
    });
    expect(isCompleteCoverage(coverage)).toBe(false);
    expect(isCompleteCoverage(coverageOf(buildSyntheticStructure()))).toBe(
      true,
    );
  });
  it("separa entradas e automáticas pelo sufixo (auto) e preserva Grupos Q:X como auxiliar", () => {
    const debts = documented.sheets.find((s) => s.key === "debts")!;
    expect(autoColumns(debts.headers!)).toEqual([
      "D",
      "I",
      "J",
      "K",
      "L",
      "M",
      "N",
      "O",
      "P",
    ]);
    expect(inputRunsOf(debts)).toEqual([
      [0, 2],
      [4, 7],
      [16, 21],
    ]);
    const groups = documented.sheets.find((s) => s.key === "debtGroups")!;
    expect(groups.auxiliary?.[0]).toMatchObject({ range: "Q1:X1" });
    expect(groups.auxiliary?.[0].headers).toHaveLength(8);
    expect(inputRunsOf(groups).flat()).not.toContain(16);
  });
});

describe("comparação estrutural: desconhecido não é equivalente (#162/F6)", () => {
  const documented = buildStructureManifest();
  const synthetic = buildSyntheticStructure();
  it("cópia do manifesto não é evidência independente nem equivalente", () => {
    const self = compareStructure(documented, documented);
    expect(self.independent).toBe(false);
    expect(self.equivalent).toBe(false);
    expect(self.resetReady).toBe(false);
    expect(self.notVerified.length).toBeGreaterThan(0);
    const copy = compareStructure(synthetic, structuredClone(synthetic));
    expect(copy.independent).toBe(false);
    expect(copy.equivalent).toBe(false);
    expect(
      compareStructure(synthetic, capture(synthetic, "outra")).equivalent,
    ).toBe(true);
  });
  it("captura parcial lista o que não foi verificado e não vira equivalente", () => {
    const observed = capture(documented);
    const report = compareStructure(documented, observed);
    expect(report.drifts.filter((d) => d.severity === "error")).toEqual([]);
    expect(report.independent).toBe(true);
    expect(report.equivalent).toBe(false);
    const aspects = new Set(report.notVerified.map((n) => n.aspect));
    expect(aspects).toEqual(
      new Set(["formulas", "validations", "formats", "ranges"]),
    );
    expect(
      report.notVerified.some(
        (n) => n.sheet === "Dívidas" && n.aspect === "formulas",
      ),
    ).toBe(true);
  });
  it("desconhecido em qualquer lado e vazio são coisas distintas", () => {
    const observed = capture(synthetic);
    sheetOf(observed, "Acordos").formulas = null;
    sheetOf(observed, "Pessoas").headers = null;
    const left = compareStructure(synthetic, observed);
    expect(left.drifts).toEqual([]);
    expect(left.notVerified).toEqual(
      expect.arrayContaining([
        { sheet: "Acordos", aspect: "formulas", operational: true },
        { sheet: "Pessoas", aspect: "headers", operational: true },
      ]),
    );
    const unknownExpected = structuredClone(synthetic);
    sheetOf(unknownExpected, "Rateios").validations = null;
    expect(
      compareStructure(unknownExpected, capture(synthetic)).notVerified,
    ).toContainEqual({
      sheet: "Rateios",
      aspect: "validations",
      operational: true,
    });
    const emptyVsRule = capture(synthetic);
    sheetOf(emptyVsRule, "Dívidas").formats = [];
    expect(codes(compareStructure(synthetic, emptyVsRule))).toContain(
      "Dívidas:formats:rule_missing@H",
    );
  });
  it("locale/fuso ausentes são não verificados e divergentes são erro", () => {
    const observed = capture(synthetic) as {
      -readonly [K in keyof StructureManifest]: StructureManifest[K];
    };
    observed.locale = null;
    observed.timeZone = "UTC";
    const report = compareStructure(synthetic, observed);
    expect(report.notVerified).toContainEqual({
      sheet: null,
      aspect: "locale",
      operational: true,
    });
    expect(codes(report)).toContain("-:timeZone:value_changed");
  });
  it("não detecta drift de cabeçalho contra o template sintético; extras Q:X são a área auxiliar", () => {
    const observed = capture(synthetic);
    for (const sheet of observed.sheets as Mutable[]) {
      const rows = template[sheet.name];
      sheet.headers = rows?.length ? (rows[0] as string[]) : null;
    }
    const report = compareStructure(synthetic, observed);
    expect(report.drifts.filter((d) => d.severity === "error")).toEqual([]);
    expect(report.drifts).toEqual([]);
  });
});

describe("detecção de divergências por mutação (#162/F6)", () => {
  const synthetic = buildSyntheticStructure();
  const mutate = (change: (m: StructureManifest) => void) => {
    const observed = capture(synthetic);
    change(observed);
    return compareStructure(synthetic, observed);
  };
  const cases: [string, (m: StructureManifest) => void, string][] = [
    [
      "cabeçalho alterado",
      (m) => ((sheetOf(m, "Dívidas").headers as string[])[7] = "Valor"),
      "Dívidas:headers:header_changed@H",
    ],
    [
      "cabeçalho removido",
      (m) => (sheetOf(m, "Pessoas").headers as string[]).pop(),
      "Pessoas:headers:header_missing@J",
    ],
    [
      "fórmula alterada",
      (m) =>
        ((
          sheetOf(m, "Dívidas").formulas as unknown as { formula: string }[]
        )[0].formula = "=0"),
      "Dívidas:formulas:rule_changed@D",
    ],
    [
      "fórmula ausente",
      (m) => (sheetOf(m, "Dívidas").formulas as unknown[]).shift(),
      "Dívidas:formulas:rule_missing@D",
    ],
    [
      "fórmula extra",
      (m) =>
        (sheetOf(m, "Dívidas").formulas as unknown[]).push({
          column: "Z",
          formula: "=1",
          range: "2:2",
        }),
      "Dívidas:formulas:rule_extra@Z",
    ],
    [
      "validação alterada",
      (m) =>
        (sheetOf(m, "Recebimentos").validations as unknown[]).splice(0, 1, {
          column: "M",
          values: ["x"],
          range: "2:10000",
        }),
      "Recebimentos:validations:rule_changed@M",
    ],
    [
      "validação ausente",
      (m) => (sheetOf(m, "Pagamentos").validations = []),
      "Pagamentos:validations:rule_missing@K",
    ],
    [
      "formato alterado",
      (m) =>
        ((
          sheetOf(m, "Dívidas").formats as unknown as { pattern: string }[]
        )[0].pattern = "0"),
      "Dívidas:formats:rule_changed@H",
    ],
    [
      "intervalo alterado",
      (m) =>
        ((
          sheetOf(m, "Dívidas").formulas as unknown as { range: string }[]
        )[0].range = "2:10"),
      "Dívidas:ranges:range_changed@D",
    ],
    [
      "grade menor que o contrato",
      (m) => (sheetOf(m, "Dívidas").grid = { rows: 5000, columns: 5 }),
      "Dívidas:ranges:grid_too_small",
    ],
    [
      "aba ausente",
      (m) =>
        ((m as unknown as { sheets: unknown[] }).sheets = m.sheets.filter(
          (s) => s.name !== "Rateios",
        )),
      "Rateios:sheet:missing_sheet",
    ],
    [
      "aba extra",
      (m) =>
        (m.sheets as unknown[]).push({
          ...sheetOf(m, "Pessoas"),
          name: "Extra",
        }),
      "Extra:sheet:extra_sheet",
    ],
    [
      "área auxiliar alterada",
      (m) => ((sheetOf(m, "Grupos de dívidas").headers as string[])[17] = "X"),
      "Grupos de dívidas:auxiliary:auxiliary_changed@Q1:X1",
    ],
    [
      "área auxiliar removida",
      (m) =>
        ((sheetOf(m, "Grupos de dívidas").headers as string[]).length = 16),
      "Grupos de dívidas:auxiliary:auxiliary_missing@Q1:X1",
    ],
    [
      "cabeçalho duplicado",
      (m) => ((sheetOf(m, "Pessoas").headers as string[])[2] = "Nome"),
      "Pessoas:headers:header_duplicate@C",
    ],
    [
      "regra duplicada",
      (m) =>
        (sheetOf(m, "Dívidas").formats as unknown[]).push({
          column: "H",
          type: "NUMBER",
          pattern: "#,##0.00",
          range: "2:10000",
        }),
      "Dívidas:formats:rule_duplicate@H",
    ],
  ];
  for (const [name, change, code] of cases)
    it(`detecta: ${name}`, () => {
      const report = mutate(change);
      expect(codes(report)).toContain(code);
      expect(report.equivalent).toBe(false);
      expect(report.resetReady).toBe(false);
    });
  it("coluna extra: erro se a área auxiliar é conhecida; compatível mas não verificada se desconhecida", () => {
    const known = mutate((m) =>
      (sheetOf(m, "Pessoas").headers as string[]).push("Extra"),
    );
    expect(codes(known)).toContain("Pessoas:auxiliary:auxiliary_changed@K");
    const documented = buildStructureManifest();
    const observed = capture(documented);
    (sheetOf(observed, "Pessoas").headers as string[]).push("Extra");
    const report = compareStructure(documented, observed);
    expect(codes(report)).toContain("Pessoas:headers:header_extra@K");
    expect(report.drifts.filter((d) => d.severity === "error")).toEqual([]);
    expect(report.notVerified).toContainEqual({
      sheet: "Pessoas",
      aspect: "auxiliary",
      operational: true,
    });
  });
});
