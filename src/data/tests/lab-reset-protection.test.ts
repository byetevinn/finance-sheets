import { describe, expect, it } from "vitest";
import { authorizeReset } from "../lab/lab-authorization";
import { resolveLabTarget, type LabConfig } from "../lab/lab-environment";
import { ExportError, inputBlocks } from "../lab/lab-export";
import type { SheetStructure, StructureManifest } from "../lab/lab-manifest";
import { createMemorySandbox } from "../lab/lab-memory-sandbox";
import { ProtectionError } from "../lab/lab-protection";
import { executeReset, ResetFailure } from "../lab/lab-reset";
import {
  buildResetPlan,
  buildRestorePlan,
  type ResetStep,
} from "../lab/lab-reset-plan";
import { validateResetPlan } from "../lab/lab-reset-validate";
import { generateLab } from "../lab/lab-seeds";
import { buildSyntheticStructure } from "../lab/lab-synthetic-structure";

const ID = "SYNTHETIC-sandbox-0001";
const config: LabConfig = {
  LAB_TARGET: "sandbox",
  LAB_SPREADSHEET_ID: ID,
  LAB_SANDBOX_CONFIRM: `sandbox:${ID}`,
  LAB_WRITE_AUTH: `write:${ID}`,
  LAB_SANDBOX_ALLOWLIST: ID,
  LAB_FORBIDDEN_IDS: "",
};
const base = buildSyntheticStructure();
const lab = generateLab("basic");
const edit = (
  sheet: string,
  change: (s: SheetStructure) => void,
  from: StructureManifest = base,
): StructureManifest => {
  const copy = structuredClone(from) as unknown as {
    sheets: SheetStructure[];
  };
  change(copy.sheets.find((s) => s.name === sheet)!);
  return copy as unknown as StructureManifest;
};
const withFormulaInInput = (from?: StructureManifest) =>
  edit(
    "Dívidas",
    (s) =>
      ((s as { formulas: unknown }).formulas = [
        ...s.formulas!,
        { column: "A", formula: "=SINTETICO(A)", range: "2:2" },
      ]),
    from,
  );
const box = (structure: StructureManifest) =>
  createMemorySandbox({
    spreadsheetId: ID,
    kind: "sandbox",
    structure,
  });
const grant = (steps: ResetStep[], manifest: StructureManifest = base) =>
  authorizeReset({
    target: resolveLabTarget(config),
    steps,
    manifest,
    config,
    operator: { ask: async () => ID },
  });
const code = (fn: () => unknown) => {
  try {
    fn();
    return "ok";
  } catch (e) {
    return (e as { code?: string }).code ?? String(e);
  }
};
const plan = () => buildResetPlan(base, lab.tables);

describe("F7 — proteção independente do sufixo (auto)", () => {
  it("fórmula em coluna de entrada esperada bloqueia a geração do plano e a exportação", () => {
    const manifest = withFormulaInInput();
    expect(() => buildResetPlan(manifest, lab.tables)).toThrow(ProtectionError);
    expect(code(() => buildResetPlan(manifest, lab.tables))).toBe(
      "input_column_conflict",
    );
    expect(() => inputBlocks(manifest, lab.tables)).toThrow(ExportError);
    expect(code(() => inputBlocks(manifest, lab.tables))).toBe(
      "input_column_conflict",
    );
  });
  it("plano manual (ou gerado antes) é recusado na validação e na concessão, sem nenhuma escrita", async () => {
    const manifest = withFormulaInInput();
    expect(validateResetPlan(plan(), manifest)).toBe("plan_formula_column");
    await expect(grant(plan(), manifest)).rejects.toThrow(
      "plan_formula_column",
    );
  });
  it("fórmula só na estrutura OBSERVADA bloqueia o preflight antes da 1ª mutação", async () => {
    const observed = box(withFormulaInInput());
    const failure = (await executeReset(await grant(plan()), observed).catch(
      (e) => e,
    )) as ResetFailure;
    expect(failure).toBeInstanceOf(ResetFailure);
    expect(failure).toMatchObject({ code: "preflight_failed", completed: 0 });
    expect(failure.partial).toBe(false);
    expect(failure.detail).toContain("plan:plan_formula_column");
    expect(observed.calls).toEqual([]);
    expect(observed.destroyedFormulas).toBe(0);
  });
  it("auxiliar declarada dentro do contrato e escrita além do limite canônico são recusadas", () => {
    const aux = edit("Pessoas", (s) => {
      (s as { auxiliary: unknown }).auxiliary = [
        { range: "B1:B1", headers: ["x"] },
      ];
    });
    expect(code(() => buildResetPlan(aux, lab.tables))).toBe(
      "input_column_conflict",
    );
    expect(validateResetPlan(plan(), aux)).toBe("plan_auxiliary_column");
    const beyond = (range: string): ResetStep[] => [
      { action: "clear", sheet: "Grupos de dívidas", range },
    ];
    // Q:X é área auxiliar fora do contrato; Z é fora do contrato e sem declaração.
    expect(validateResetPlan(beyond("'Grupos de dívidas'!Q2:Q9"), base)).toBe(
      "plan_columns",
    );
    expect(validateResetPlan(beyond("'Grupos de dívidas'!A2:Z9"), base)).toBe(
      "plan_columns",
    );
  });
  it("estrutura incompleta ou limite canônico incoerente nunca omite aba em silêncio", () => {
    const noHeaders = edit("Pessoas", (s) => {
      (s as { headers: unknown }).headers = null;
    });
    expect(code(() => buildResetPlan(noHeaders, lab.tables))).toBe(
      "contract_width_unknown",
    );
    const badEnd = edit("Pessoas", (s) => {
      (s as { end: string }).end = "Z";
    });
    expect(code(() => buildResetPlan(badEnd, lab.tables))).toBe(
      "contract_width_unknown",
    );
    expect(code(() => inputBlocks(noHeaders, lab.tables))).toBe(
      "contract_width_unknown",
    );
  });
  it("cabeçalhos reordenados na observação bloqueiam antes de escrever", async () => {
    const swapped = edit("Dívidas", (s) => {
      const h = s.headers as string[];
      [h[0], h[1]] = [h[1], h[0]];
    });
    const observed = box(swapped);
    const failure = (await executeReset(await grant(plan()), observed).catch(
      (e) => e,
    )) as ResetFailure;
    expect(failure.code).toBe("preflight_failed");
    expect(observed.calls).toEqual([]);
  });
  it("coluna não automática vira automática na observação: nenhuma escrita sobre ela", async () => {
    const reordered = edit("Dívidas", (s) => {
      (s.headers as string[])[1] = "Nome (auto)";
    });
    const observed = box(reordered);
    const failure = (await executeReset(await grant(plan()), observed).catch(
      (e) => e,
    )) as ResetFailure;
    expect(failure.code).toBe("preflight_failed");
    expect(failure.detail.some((d) => d.includes("header_changed"))).toBe(true);
    expect(observed.calls).toEqual([]);
  });
  it("linhas além da grade observada bloqueiam", async () => {
    const small = edit("Dívidas", (s) => {
      (s as { grid: unknown }).grid = { rows: 10, columns: 40 };
    });
    expect(validateResetPlan(plan(), base, small)).toBe("plan_rows");
  });
});

describe("F7 — restauração de fórmulas com validação exata", () => {
  const observed = async () => {
    const b = box(base);
    await b.write(ID, "'Dívidas'!K2:K2", [["x"]]);
    return b;
  };
  it("restauração válida gera 1 passo ancorado e passa na validação contra o observado", async () => {
    const b = await observed();
    const seen = await b.readStructure();
    const { steps, unrestorable } = buildRestorePlan(base, seen);
    expect(unrestorable).toEqual([]);
    expect(steps).toHaveLength(1);
    // Contra o observado, a fórmula ausente não bloqueia a validação do passo.
    expect(validateResetPlan(steps, base, seen)).toBeNull();
  });
  const formulaStep = (
    values: unknown,
    range = "'Dívidas'!K2:K2",
  ): ResetStep[] => [
    { action: "formula", sheet: "Dívidas", range, values } as ResetStep,
  ];
  const k = base.sheets
    .find((s) => s.name === "Dívidas")!
    .formulas!.find((f) => f.column === "K")!.formula;
  const cases: [string, ResetStep[]][] = [
    ["forma 2x1", formulaStep([[k], [k]], "'Dívidas'!K2:K3")],
    ["forma 1x2", formulaStep([[k, k]])],
    ["valor ausente", formulaStep([[]])],
    ["valor sem '='", formulaStep([["texto"]])],
    ["fórmula diferente da comprovada", formulaStep([["=OUTRA()"]])],
    ["linha fora da âncora", formulaStep([[k]], "'Dívidas'!K3:K3")],
    ["coluna de entrada", formulaStep([[k]], "'Dívidas'!A2:A2")],
    ["coluna sem fórmula comprovada", formulaStep([[k]], "'Dívidas'!L2:L2")],
  ];
  for (const [name, steps] of cases)
    it(`recusa: ${name}`, () => {
      expect(validateResetPlan(steps, base)).toBe("plan_formula");
    });
  it("ambiguidade (regra duplicada) é irrestaurável; nada é inferido", async () => {
    const dup = edit("Dívidas", (s) => {
      (s as { formulas: unknown }).formulas = [
        ...s.formulas!,
        { column: "K", formula: "=OUTRA()", range: "2:2" },
      ];
    });
    const b = await observed();
    const { steps, unrestorable } = buildRestorePlan(
      dup,
      await b.readStructure(),
    );
    expect(steps.filter((s) => s.range.includes("K2"))).toEqual([]);
    expect(unrestorable).toContain("Dívidas!K");
  });
  it("restauração sobre coluna que a observação não reconhece como automática é recusada", async () => {
    const b = await observed();
    const seen = await b.readStructure();
    const { steps } = buildRestorePlan(base, seen);
    const notAuto = edit(
      "Dívidas",
      (s) => {
        (s.headers as string[])[10] = "Saldo";
      },
      seen,
    );
    expect(validateResetPlan(steps, base, notAuto)).toBe("plan_headers");
  });
  it("caminho normal permanece idempotente e sem fórmula destruída", async () => {
    const b = box(base);
    await executeReset(await grant(plan()), b);
    const first = JSON.stringify(b.readTable("Dívidas"));
    await executeReset(await grant(plan()), b);
    expect(JSON.stringify(b.readTable("Dívidas"))).toBe(first);
    expect(b.destroyedFormulas).toBe(0);
  });
});
