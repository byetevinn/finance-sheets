import { describe, expect, it } from "vitest";
import { authorizeReset, type OperatorChannel } from "../lab/lab-authorization";
import { resolveLabTarget, type LabConfig } from "../lab/lab-environment";
import { createMemorySandbox } from "../lab/lab-memory-sandbox";
import { buildStructureManifest } from "../lab/lab-manifest";
import { executeReset } from "../lab/lab-reset";
import { buildResetPlan, type ResetStep } from "../lab/lab-reset-plan";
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
