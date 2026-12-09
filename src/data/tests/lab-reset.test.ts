import { afterEach, describe, expect, it } from "vitest";
import { authorizeReset, type OperatorChannel } from "../lab/lab-authorization";
import {
  isResolvedTarget,
  resolveLabTarget,
  type LabConfig,
} from "../lab/lab-environment";
import { createMemorySandbox } from "../lab/lab-memory-sandbox";
import { buildStructureManifest, inputRuns } from "../lab/lab-manifest";
import { executeReset } from "../lab/lab-reset";
import {
  buildResetPlan,
  parseRange,
  splitTable,
  validateResetPlan,
  type ResetStep,
} from "../lab/lab-reset-plan";
import { generateLab } from "../lab/lab-seeds";
import { buildSyntheticStructure } from "../lab/lab-synthetic-structure";

const ID = "SYNTHETIC-sandbox-0001";
const sandboxConfig: LabConfig = {
  LAB_TARGET: "sandbox",
  LAB_SPREADSHEET_ID: ID,
  LAB_SANDBOX_CONFIRM: `sandbox:${ID}`,
  LAB_WRITE_AUTH: `write:${ID}`,
  LAB_SANDBOX_ALLOWLIST: `OUTRO-ID,${ID}`,
};
const operator = (answer = ID): OperatorChannel & { prompts: string[] } => {
  const prompts: string[] = [];
  return { prompts, ask: async (prompt) => (prompts.push(prompt), answer) };
};
const structure = buildSyntheticStructure();
const tables = () => generateLab("complete", { seed: 1 }).tables;
const sandbox = (failOnCall?: number) =>
  createMemorySandbox({
    spreadsheetId: ID,
    kind: "sandbox",
    structure,
    failOnCall,
  });
async function grantFor(
  steps: ResetStep[],
  overrides: Partial<Parameters<typeof authorizeReset>[0]> = {},
) {
  return authorizeReset({
    target: resolveLabTarget(sandboxConfig),
    steps,
    manifest: structure,
    config: sandboxConfig,
    operator: operator(),
    ...overrides,
  });
}
const reason = async (promise: Promise<unknown>) =>
  promise.then(
    () => "ok",
    (e: Error & { code?: string }) => e.code ?? e.message,
  );

describe("alvo do laboratório (#162/F3)", () => {
  afterEach(() => {
    delete process.env.VITE_SPREADSHEET_ID;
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
      const runs = inputRuns(sheet.headers!);
      expect(range.r1).toBeGreaterThanOrEqual(2);
      expect(runs.some(([a, b]) => range.c1 >= a && range.c2 <= b)).toBe(true);
    }
    expect(
      plan.find((s) => s.sheet === "Dívidas" && s.action === "clear")?.range,
    ).toBe("'Dívidas'!A2:C10000");
    expect(
      plan
        .filter((s) => s.sheet === "Grupos de dívidas")
        .every((s) => !/[Q-X]\d/.test(s.range)),
    ).toBe(true);
    expect(validateResetPlan(plan, structure)).toBeNull();
  });
  it("splitTable separa entradas de derivadas pelo cabeçalho", () => {
    const [headers, ...rows] = tables()["Dívidas"];
    const { input, derived } = splitTable(headers as string[], rows);
    expect(input[0][10]).toBeNull();
    expect(derived[0][10]).toBe(rows[0][10]);
    expect(input[0][7]).toBe(rows[0][7]);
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

describe("autorização vinculada (#162/F3): nenhuma rejeição chama o writer", () => {
  const steps = buildResetPlan(structure, tables());
  const assertNoCalls = (box: ReturnType<typeof sandbox>) =>
    expect(box.calls).toEqual([]);
  it("alvo forjado, sem allowlist, sem intenção de escrita, sem operador ou com confirmação errada", async () => {
    const box = sandbox();
    const forged = { kind: "sandbox" as const, label: "x", spreadsheetId: ID };
    expect(await reason(grantFor(steps, { target: forged }))).toBe(
      "target_forged",
    );
    expect(
      await reason(
        grantFor(steps, {
          config: { ...sandboxConfig, LAB_SANDBOX_ALLOWLIST: "OUTRO" },
        }),
      ),
    ).toBe("destination_not_allowlisted");
    expect(
      await reason(
        grantFor(steps, {
          config: { ...sandboxConfig, LAB_WRITE_AUTH: "write:OUTRO" },
        }),
      ),
    ).toBe("write_not_authorized");
    expect(await reason(grantFor(steps, { operator: undefined }))).toBe(
      "operator_required",
    );
    expect(await reason(grantFor(steps, { operator: operator("OUTRO") }))).toBe(
      "operator_not_confirmed",
    );
    expect(
      await reason(grantFor(steps, { manifest: buildStructureManifest() })),
    ).toBe("manifest_incomplete");
    assertNoCalls(box);
  });
  it("mostra ao operador o rótulo, o destino e o resumo do plano", async () => {
    const op = operator();
    await grantFor(steps, { operator: op });
    expect(op.prompts[0]).toMatch(
      /SANDBOX SINTÉTICA[\s\S]*SYNTHETIC-sandbox-0001[\s\S]*sha256/,
    );
  });
  it("plano inválido não gera concessão", async () => {
    const bad = [
      { action: "clear", sheet: "Dívidas", range: "'Dívidas'!D2:D9" },
    ] as ResetStep[];
    expect(await reason(grantFor(bad))).toBe("plan_auto_column");
  });
  it("concessão forjada, reutilizada ou com writer de outro ID/tipo é recusada sem chamadas", async () => {
    const box = sandbox();
    const grant = await grantFor(steps);
    expect(await reason(executeReset({ ...grant }, box))).toBe("grant_forged");
    const other = createMemorySandbox({
      spreadsheetId: "OUTRO",
      kind: "sandbox",
      structure,
    });
    expect(await reason(executeReset(grant, other))).toBe("writer_mismatch");
    const mock = createMemorySandbox({ structure });
    expect(await reason(executeReset(grant, mock))).toBe("writer_mismatch");
    assertNoCalls(box);
    assertNoCalls(other);
    expect((await executeReset(grant, box)).steps).toBe(steps.length);
    expect(await reason(executeReset(grant, box))).toBe("grant_consumed");
  });
  it("alterar o plano ou o manifesto depois da aprovação não muda o que é executado", async () => {
    const mutable = structuredClone(steps);
    const manifest = structuredClone(structure) as unknown as {
      sheets: { name: string }[];
    };
    const grant = await grantFor(mutable, { manifest: manifest as never });
    mutable.push({
      action: "clear",
      sheet: "Dívidas",
      range: "'Dívidas'!D2:D9",
    });
    (mutable[0] as { range: string }).range = "'Dívidas'!D2:D9";
    manifest.sheets.length = 0;
    expect(
      Object.isFrozen(grant) &&
        Object.isFrozen(grant.steps) &&
        Object.isFrozen(grant.steps[0]),
    ).toBe(true);
    expect(
      () =>
        (((grant.steps as ResetStep[])[0] as { range: string }).range = "x"),
    ).toThrow();
    const box = sandbox();
    expect((await executeReset(grant, box)).steps).toBe(steps.length);
    expect(box.destroyedFormulas).toBe(0);
  });
  it("a writer recusa um ID diferente do vinculado", async () => {
    const box = sandbox();
    await expect(box.clear("OUTRO", "'Pessoas'!A2:B3")).rejects.toThrow(
      "writer_id_mismatch",
    );
  });
});
