import { describe, expect, it } from "vitest";
import {
  CAPTURE_LIMITS,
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
  const withValidation = (r: typeof raw) =>
    r.sheets.find((x: { validations?: unknown[] }) => x.validations?.length);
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
          {
            column: "A",
            condition: "ONE_OF_LIST",
            values: Array(501).fill("x"),
          },
        ]),
      "validation",
    ],
    [
      "validação sem condição",
      (r) => delete withValidation(r).validations[0].condition,
      "validation_condition",
    ],
    [
      "opção strict não booleana",
      (r) => (withValidation(r).validations[0].strict = "sim"),
      "validation",
    ],
    [
      "intervalo invertido",
      (r) => (r.sheets[0].formulas[0].range = "5:2"),
      "formula",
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
      code(() =>
        parseStructureCaptureText(" ".repeat(CAPTURE_LIMITS.bytes + 1)),
      ),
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
