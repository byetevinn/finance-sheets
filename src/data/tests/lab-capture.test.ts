import { describe, expect, it } from "vitest";
import { captureFromSheetsApi } from "../lab/lab-capture-api";
import {
  CaptureError,
  parseStructureCapture,
  parseStructureCaptureText,
  serializeStructure,
} from "../lab/lab-capture";
import { compareStructure } from "../lab/lab-compare";
import { createMemorySandbox } from "../lab/lab-memory-sandbox";
import { buildSyntheticStructure } from "../lab/lab-synthetic-structure";

const structure = buildSyntheticStructure();
const code = (fn: () => unknown) => {
  try {
    fn();
    return "ok";
  } catch (e) {
    return e instanceof CaptureError ? e.code : String(e);
  }
};

describe("importação de captura sanitizada (#162/F6)", () => {
  const raw = JSON.parse(serializeStructure(structure));
  it("ida e volta preserva o manifesto e a captura é comparável", async () => {
    // Uma captura real traz as colunas auxiliares contíguas; o writer em memória as reproduz.
    const observed = await createMemorySandbox({ structure }).readStructure();
    const parsed = parseStructureCaptureText(serializeStructure(observed));
    expect(parsed.sheets).toHaveLength(17);
    expect(parsed.provenance).toEqual({
      kind: "capture",
      label: "memory:mock:local",
    });
    const report = compareStructure(structure, {
      ...parsed,
      provenance: { kind: "capture", label: "outra" },
    });
    expect(report.drifts).toEqual([]);
  });
  const mutate = (change: (r: typeof raw) => void) => {
    const copy = structuredClone(raw);
    change(copy);
    return () => parseStructureCapture(copy);
  };
  const cases: [string, (r: typeof raw) => void, string][] = [
    [
      "declarar-se documentado",
      (r) => (r.provenance = { kind: "documented" }),
      "not_a_capture",
    ],
    ["rótulo inválido", (r) => (r.provenance.label = "Com Espaço"), "label"],
    ["versão desconhecida", (r) => (r.version = 1), "version"],
    [
      "campo desconhecido na raiz",
      (r) => (r.cells = [["valor"]]),
      "root_fields",
    ],
    [
      "campo desconhecido na aba",
      (r) => (r.sheets[0].values = [["real"]]),
      "sheet_fields",
    ],
    [
      "regra com campo extra",
      (r) => (r.sheets[0].formulas[0].note = "x"),
      "formula",
    ],
    [
      "fórmula com planilha externa",
      (r) => (r.sheets[0].formulas[0].formula = '=IMPORTRANGE("x";"A1")'),
      "sensitive_content",
    ],
    [
      "fórmula com URL",
      (r) =>
        (r.sheets[0].formulas[0].formula = '=HYPERLINK("https://example.com")'),
      "sensitive_content",
    ],
    [
      "identificador longo",
      (r) => (r.sheets[0].headers[0] = "A".repeat(40)),
      "sensitive_content",
    ],
    [
      "e-mail em cabeçalho",
      (r) => (r.sheets[0].headers[1] = "a@b.com"),
      "sensitive_content",
    ],
    [
      "coluna inválida",
      (r) => (r.sheets[0].formulas[0].column = "d2"),
      "formula",
    ],
    [
      "intervalo inválido",
      (r) => (r.sheets[0].formulas[0].range = "2-10"),
      "formula",
    ],
    [
      "grade inválida",
      (r) => (r.sheets[0].grid = { rows: 0, columns: 1 }),
      "grid",
    ],
    [
      "abas em excesso",
      (r) => (r.sheets = Array.from({ length: 65 }, () => r.sheets[0])),
      "sheets",
    ],
    [
      "lista de validação gigante",
      (r) =>
        (r.sheets[1].validations = [
          { column: "A", values: Array(501).fill("x") },
        ]),
      "validation",
    ],
    ["raiz não objeto", () => null, "root"],
  ];
  for (const [name, change, expected] of cases)
    it(`rejeita: ${name}`, () => {
      expect(
        code(
          name === "raiz não objeto"
            ? () => parseStructureCapture(null)
            : mutate(change),
        ),
      ).toBe(expected);
    });
  it("rejeita JSON inválido e arquivo grande demais", () => {
    expect(code(() => parseStructureCaptureText("{"))).toBe("invalid_json");
    expect(
      code(() => parseStructureCaptureText(" ".repeat(1024 * 1024 + 1))),
    ).toBe("too_large");
  });
  it("desconhecido continua desconhecido: null não vira vazio", () => {
    const copy = structuredClone(raw);
    copy.sheets[0].formulas = null;
    copy.sheets[0].grid = null;
    const parsed = parseStructureCapture(copy);
    expect(parsed.sheets[0].formulas).toBeNull();
    expect(parsed.sheets[0].grid).toBeNull();
  });
});

describe("sanitização da resposta spreadsheets.get (#162/F6)", () => {
  const cell = (extra: Record<string, unknown> = {}) => ({ ...extra });
  const header = (text: string) => ({
    userEnteredValue: { stringValue: text },
  });
  const payload = (secret = "VALOR-REAL-123") => ({
    properties: {
      locale: "pt_BR",
      timeZone: "America/Sao_Paulo",
      title: "Nome Real da Planilha",
    },
    sheets: [
      {
        properties: {
          title: "Pessoas",
          sheetType: "GRID",
          gridProperties: { rowCount: 1500, columnCount: 12 },
        },
        data: [
          {
            startRow: 0,
            startColumn: 0,
            rowData: [
              {
                values: [
                  header("ID pessoa"),
                  header("Nome"),
                  header("Saldo aberto (auto)"),
                ],
              },
              {
                values: [
                  cell({
                    userEnteredValue: { stringValue: secret },
                    userEnteredFormat: { numberFormat: { type: "TEXT" } },
                  }),
                  cell({
                    userEnteredValue: { stringValue: secret },
                    dataValidation: {
                      condition: {
                        type: "ONE_OF_LIST",
                        values: [
                          { userEnteredValue: "A" },
                          { userEnteredValue: "B" },
                        ],
                      },
                    },
                  }),
                  cell({
                    userEnteredValue: { formulaValue: "=SOMA(A:A)" },
                    effectiveValue: { numberValue: 9999 },
                  }),
                ],
              },
            ],
          },
          {
            startRow: 1499,
            startColumn: 0,
            rowData: [
              {
                values: [
                  cell({
                    userEnteredFormat: { numberFormat: { type: "TEXT" } },
                  }),
                  cell({
                    dataValidation: {
                      condition: {
                        type: "ONE_OF_LIST",
                        values: [{ userEnteredValue: "A" }],
                      },
                    },
                  }),
                  cell({}),
                ],
              },
            ],
          },
        ],
      },
      {
        properties: {
          title: "Dashboard",
          sheetType: "GRID",
          gridProperties: { rowCount: 100, columnCount: 5 },
        },
      },
    ],
  });
  it("retém só metadados, jamais valores de células nem o título da planilha", () => {
    const manifest = captureFromSheetsApi(payload(), "sandbox-ficticia-1");
    const text = serializeStructure(manifest);
    expect(text).not.toContain("VALOR-REAL-123");
    expect(text).not.toContain("Nome Real da Planilha");
    expect(text).not.toContain("9999");
    const people = manifest.sheets[0];
    expect(people).toMatchObject({
      name: "Pessoas",
      operational: true,
      headers: ["ID pessoa", "Nome", "Saldo aberto (auto)"],
      grid: { rows: 1500, columns: 12 },
    });
    expect(people.formulas).toEqual([
      { column: "C", formula: "=SOMA(A:A)", range: "2:2" },
    ]);
    expect(people.formats).toEqual([
      { column: "A", type: "TEXT", pattern: null, range: "2:1500" },
    ]);
    expect(people.validations).toEqual([
      { column: "B", values: ["A", "B"], range: "2:1500" },
    ]);
    expect(manifest).toMatchObject({
      locale: "pt_BR",
      timeZone: "America/Sao_Paulo",
      provenance: { kind: "capture", label: "sandbox-ficticia-1" },
    });
    expect(manifest.sheets[1]).toMatchObject({
      name: "Dashboard",
      operational: false,
      headers: null,
    });
  });
  it("amostragem insuficiente deixa desconhecido o que não foi capturado (auxiliar, abas ausentes)", () => {
    const report = compareStructure(
      structure,
      captureFromSheetsApi(payload(), "sandbox-ficticia-1"),
    );
    expect(report.independent).toBe(true);
    expect(report.equivalent).toBe(false);
    expect(report.drifts.some((d) => d.code === "missing_sheet")).toBe(true);
  });
  it("rejeita resposta sem dimensões da grade", () => {
    const missing = payload();
    delete (missing.sheets[0].properties as { gridProperties?: unknown })
      .gridProperties;
    expect(
      code(() => captureFromSheetsApi(missing, "sandbox-ficticia-1")),
    ).toBe("grid");
  });
  it("rejeita fórmulas com referência externa e tipos de aba não suportados", () => {
    const bad = payload();
    (
      bad.sheets[0].data![0].rowData![1].values![2] as {
        userEnteredValue: { formulaValue: string };
      }
    ).userEnteredValue.formulaValue = '=IMPORTRANGE("abc";"A1")';
    expect(code(() => captureFromSheetsApi(bad, "sandbox-ficticia-1"))).toBe(
      "sensitive_content",
    );
    const chart = payload();
    chart.sheets[1].properties.sheetType = "OBJECT";
    expect(code(() => captureFromSheetsApi(chart, "sandbox-ficticia-1"))).toBe(
      "sheet",
    );
    expect(
      code(() =>
        captureFromSheetsApi(
          payload(),
          "ID-REAL-QUE-PARECE-UM-TOKEN-LONGO-0000000",
        ),
      ),
    ).toBe("sensitive_content");
  });
});
