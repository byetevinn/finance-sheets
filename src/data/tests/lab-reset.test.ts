import { afterEach, beforeEach, describe, expect, it } from "vitest";
import {
  isResolvedTarget,
  resolveLabTarget,
  type LabConfig,
} from "../lab/lab-environment";
import { inputRunsOf } from "../lab/lab-protection";
import {
  buildResetPlan,
  parseRange,
  type ResetStep,
} from "../lab/lab-reset-plan";
import { validateResetPlan } from "../lab/lab-reset-validate";
import { generateLab } from "../lab/lab-seeds";
import { buildSyntheticStructure } from "../lab/lab-synthetic-structure";

const ID = "SYNTHETIC-sandbox-0001";
const sandboxConfig: LabConfig = {
  LAB_TARGET: "sandbox",
  LAB_SPREADSHEET_ID: ID,
  LAB_SANDBOX_CONFIRM: `sandbox:${ID}`,
  LAB_WRITE_AUTH: `write:${ID}`,
  LAB_SANDBOX_ALLOWLIST: `OUTRO-ID,${ID}`,
  LAB_FORBIDDEN_IDS: "",
};
const structure = buildSyntheticStructure();
const tables = () => generateLab("complete", { seed: 1 }).tables;

describe("alvo do laboratório (#162/F3)", () => {
  // O Vitest copia variáveis VITE_* de arquivos .env locais para process.env: isola os testes
  // para nunca dependerem (nem expor) valores do ambiente do desenvolvedor.
  const saved = process.env.VITE_SPREADSHEET_ID;
  beforeEach(() => {
    delete process.env.VITE_SPREADSHEET_ID;
  });
  afterEach(() => {
    if (saved === undefined) delete process.env.VITE_SPREADSHEET_ID;
    else process.env.VITE_SPREADSHEET_ID = saved;
  });
  it("padrão é mock; produção, ID reservado e alvo desconhecido são recusados", () => {
    const mock = resolveLabTarget();
    expect(mock).toMatchObject({ kind: "mock", spreadsheetId: "mock:local" });
    expect(Object.isFrozen(mock) && isResolvedTarget(mock)).toBe(true);
    for (const [config, code] of [
      [{ LAB_TARGET: "production" }, "production_forbidden"],
      [{ LAB_TARGET: "prod" }, "unknown_target"],
      [{ LAB_SPREADSHEET_ID: ID }, "mock_with_destination"],
      [{ LAB_TARGET: "sandbox" }, "sandbox_without_destination"],
      [
        { LAB_TARGET: "sandbox", LAB_SPREADSHEET_ID: "mock:local" },
        "reserved_id",
      ],
      [
        { LAB_TARGET: "sandbox", LAB_SPREADSHEET_ID: ID },
        "forbidden_list_required",
      ],
      [
        {
          LAB_TARGET: "sandbox",
          LAB_SPREADSHEET_ID: ID,
          LAB_FORBIDDEN_IDS: "",
        },
        "destination_not_confirmed",
      ],
      [
        { ...sandboxConfig, LAB_FORBIDDEN_IDS: `x,${ID}` },
        "destination_is_forbidden",
      ],
    ] as [LabConfig, string][])
      expect(() => resolveLabTarget(config)).toThrow(code);
  });
  it("recusa o ID de produção do ambiente, se definido, e rotula a sandbox", () => {
    process.env.VITE_SPREADSHEET_ID = ID;
    expect(() => resolveLabTarget(sandboxConfig)).toThrow(
      "destination_is_forbidden",
    );
    delete process.env.VITE_SPREADSHEET_ID;
    expect(resolveLabTarget(sandboxConfig).label).toContain("SANDBOX");
  });
});

describe("plano de reset: só entradas (#162/F2)", () => {
  const plan = buildResetPlan(structure, tables());
  it("é determinístico, cobre as 14 abas e nunca toca automáticas, cabeçalho ou auxiliares", () => {
    expect(plan).toEqual(buildResetPlan(structure, tables()));
    expect(new Set(plan.map((s) => s.sheet)).size).toBe(14);
    expect(plan.some((s) => s.sheet === "Dashboard")).toBe(false);
    for (const step of plan) {
      const range = parseRange(step.range)!;
      const sheet = structure.sheets.find((s) => s.name === step.sheet)!;
      const runs = inputRunsOf(sheet);
      expect(range.r1).toBeGreaterThanOrEqual(2);
      expect(runs.some(([a, b]) => range.c1 >= a && range.c2 <= b)).toBe(true);
    }
    expect(
      plan.find((s) => s.sheet === "Dívidas" && s.action === "clear")?.range,
    ).toBe("'Dívidas'!A2:C5000");
    expect(
      plan
        .filter((s) => s.sheet === "Grupos de dívidas")
        .every((s) => !/[Q-X]\d/.test(s.range)),
    ).toBe(true);
    expect(validateResetPlan(plan, structure)).toBeNull();
  });
  it("tabela acima da grade é recusada antes de gerar passos", () => {
    const big = {
      Pessoas: [["h"], ...Array.from({ length: 10000 }, () => ["x"])],
    };
    expect(() => buildResetPlan(structure, big)).toThrow("plan_exceeds_grid");
  });
  const cases: [string, (p: ResetStep[]) => ResetStep[], string][] = [
    ["vazio", () => [], "plan_size"],
    [
      "coluna automática",
      () => [{ action: "clear", sheet: "Dívidas", range: "'Dívidas'!D2:D10" }],
      "plan_auto_column",
    ],
    [
      "intervalo mistura automática",
      () => [{ action: "clear", sheet: "Dívidas", range: "'Dívidas'!A2:E10" }],
      "plan_auto_column",
    ],
    [
      "área auxiliar fora do contrato",
      () => [
        {
          action: "clear",
          sheet: "Grupos de dívidas",
          range: "'Grupos de dívidas'!R2:R10",
        },
      ],
      "plan_columns",
    ],
    [
      "aba de apresentação",
      () => [
        { action: "clear", sheet: "Dashboard", range: "'Dashboard'!A2:A3" },
      ],
      "plan_sheet",
    ],
    [
      "cabeçalho (linha 1)",
      () => [{ action: "clear", sheet: "Pessoas", range: "'Pessoas'!A1:B1" }],
      "plan_rows",
    ],
    [
      "linhas além da grade",
      () => [
        { action: "clear", sheet: "Pessoas", range: "'Pessoas'!A2:B10001" },
      ],
      "plan_rows",
    ],
    [
      "intervalo malformado",
      () => [{ action: "clear", sheet: "Pessoas", range: "Pessoas!A2" }],
      "plan_range",
    ],
    [
      "aba divergente do intervalo",
      () => [{ action: "clear", sheet: "Pessoas", range: "'Dívidas'!A2:B3" }],
      "plan_range",
    ],
    [
      "ação desconhecida",
      () => [
        {
          action: "drop",
          sheet: "Pessoas",
          range: "'Pessoas'!A2:B3",
        } as unknown as ResetStep,
      ],
      "plan_action",
    ],
    [
      "forma divergente",
      () => [
        {
          action: "write",
          sheet: "Pessoas",
          range: "'Pessoas'!A2:B3",
          values: [["a", "b"]],
        },
      ],
      "plan_shape",
    ],
    [
      "fórmula injetada em texto",
      () => [
        {
          action: "write",
          sheet: "Pessoas",
          range: "'Pessoas'!A2:B2",
          values: [["=IMPORTRANGE()", "x"]],
        },
      ],
      "plan_value",
    ],
    [
      "número inválido",
      () => [
        {
          action: "write",
          sheet: "Pessoas",
          range: "'Pessoas'!A2:B2",
          values: [[NaN, "x"]],
        },
      ],
      "plan_value",
    ],
    [
      "escritas sobrepostas",
      () => [
        {
          action: "write",
          sheet: "Pessoas",
          range: "'Pessoas'!A2:B2",
          values: [["a", "b"]],
        },
        {
          action: "write",
          sheet: "Pessoas",
          range: "'Pessoas'!B2:C2",
          values: [["a", "b"]],
        },
      ],
      "plan_overlap",
    ],
    [
      "texto que começa com menos (fórmula)",
      () => [
        {
          action: "write",
          sheet: "Pessoas",
          range: "'Pessoas'!A2:B2",
          values: [["-1+2", "x"]],
        },
      ],
      "plan_value",
    ],
    [
      "fórmula em várias linhas",
      () => [
        {
          action: "formula",
          sheet: "Dívidas",
          range: "'Dívidas'!K2:K9",
          values: [["=SINTETICO(Dívidas!K)"]],
        },
      ],
      "plan_formula",
    ],
    [
      "fórmula fora da linha âncora",
      () => [
        {
          action: "formula",
          sheet: "Dívidas",
          range: "'Dívidas'!K3:K3",
          values: [["=SINTETICO(Dívidas!K)"]],
        },
      ],
      "plan_formula",
    ],
    [
      "fórmula fora do manifesto",
      () => [
        {
          action: "formula",
          sheet: "Dívidas",
          range: "'Dívidas'!D2:D2",
          values: [["=1"]],
        },
      ],
      "plan_formula",
    ],
  ];
  for (const [name, make, code] of cases)
    it(`rejeita plano inválido: ${name}`, () => {
      expect(validateResetPlan(make([...plan]), structure)).toBe(code);
    });
});
