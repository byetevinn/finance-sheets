import { describe, expect, it } from "vitest";
import { authorizeReset } from "../lab/lab-authorization";
import { generateInconsistent } from "../lab/lab-faults";
import { resolveLabTarget, type LabConfig } from "../lab/lab-environment";
import { createMemorySandbox } from "../lab/lab-memory-sandbox";
import { buildStructureManifest } from "../lab/lab-manifest";
import { executeReset, ResetFailure, type SheetWriter } from "../lab/lab-reset";
import {
  buildResetPlan,
  buildRestorePlan,
  type ResetStep,
} from "../lab/lab-reset-plan";
import { generateLab, type LabCase } from "../lab/lab-seeds";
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
const structure = buildSyntheticStructure();
const operator = { ask: async () => ID };
const box = (failOnCall?: number) =>
  createMemorySandbox({
    spreadsheetId: ID,
    kind: "sandbox",
    structure,
    failOnCall,
  });
const grant = (steps: ResetStep[]) =>
  authorizeReset({
    target: resolveLabTarget(config),
    steps,
    manifest: structure,
    config,
    operator,
  });
const ops = structure.sheets.filter((s) => s.operational).map((s) => s.name);
const read = (b: ReturnType<typeof box>) =>
  Object.fromEntries(ops.map((n) => [n, b.readTable(n)]));
const formulasOf = async (b: ReturnType<typeof box>) =>
  (await b.readStructure()).sheets.map((s) => [s.name, s.formulas]);
const run = async (b: ReturnType<typeof box>, lab: LabCase) =>
  executeReset(await grant(buildResetPlan(structure, lab.tables)), b);
// Valores de entrada esperados = tabela gerada sem as colunas automáticas (que são do Google).
const inputOnly = (lab: LabCase, sheet: string) => {
  const headers = lab.tables[sheet][0] as string[];
  return lab.tables[sheet].map((row, r) =>
    row.map((v, c) => (r === 0 || !/\(auto\)\s*$/i.test(headers[c]) ? v : "")),
  );
};

describe("execução do reset na sandbox vinculada (#162/F2/F3)", () => {
  it("grava somente entradas, preserva fórmulas e é idempotente em duas execuções", async () => {
    const lab = generateLab("complete", { seed: 3 });
    const b = box();
    const before = await formulasOf(b);
    const first = await run(b, lab);
    const stateOne = read(b);
    const second = await run(b, lab);
    expect(second).toEqual(first);
    expect(read(b)).toEqual(stateOne);
    expect(b.destroyedFormulas).toBe(0);
    expect(await formulasOf(b)).toEqual(before);
    for (const name of ops) {
      const want = inputOnly(lab, name);
      const got = stateOne[name].map((row) => row.slice(0, want[0].length));
      expect(got.slice(1), name).toEqual(
        want.slice(1).map((r) => r.map((v) => (v === null ? "" : v))),
      );
    }
    expect(first).toMatchObject({ spreadsheetId: ID, coverage: "complete" });
    expect(first.label).toContain("SANDBOX");
    expect(b.calls.every((c) => /^(clear|write) '/.test(c))).toBe(true);
  });
  it("reset com dados vazios apenas limpa as entradas e mantém estrutura", async () => {
    const b = box();
    await run(b, generateLab("complete"));
    await run(b, generateLab("empty"));
    for (const name of ops) expect(read(b)[name]).toHaveLength(1);
    expect(b.destroyedFormulas).toBe(0);
  });
  it("grava erros de fórmula intencionais como texto literal, sem executá-los", async () => {
    const fault = generateInconsistent("formula_error");
    const b = box();
    await executeReset(await grant(buildResetPlan(structure, fault.tables)), b);
    expect(b.readTable("Dívidas")[1][4]).toBe("#REF!");
    expect(b.destroyedFormulas).toBe(0);
  });
  it("falha intermediária é identificada, preserva fórmulas e a reexecução recupera o estado final", async () => {
    const lab = generateLab("complete", { seed: 5 });
    const clean = box();
    await run(clean, lab);
    const total = clean.calls.length;
    for (const at of [1, Math.floor(total / 2), total]) {
      const b = box(at);
      const error = await run(b, lab).catch((e) => e as ResetFailure);
      expect(error).toBeInstanceOf(ResetFailure);
      expect((error as ResetFailure).code).toBe("step_failed");
      expect((error as ResetFailure).completed).toBe(at - 1);
      expect((error as ResetFailure).partial).toBe(true);
      expect((error as ResetFailure).detail).toEqual(["write_error"]);
      expect(b.destroyedFormulas).toBe(0);
      // Recuperação: novo writer sobre o mesmo estado não existe em memória; reaplica sem falha injetada.
      const recovered = createMemorySandbox({
        spreadsheetId: ID,
        kind: "sandbox",
        structure,
      });
      await run(recovered, lab);
      expect(read(recovered)).toEqual(read(clean));
    }
  });
  it("uma execução parcial seguida de nova concessão sobre o MESMO estado converge", async () => {
    const lab = generateLab("complete", { seed: 8 });
    const flaky = box(7);
    await expect(run(flaky, lab)).rejects.toBeInstanceOf(ResetFailure);
    const partial = read(flaky);
    const clean = box();
    await run(clean, lab);
    expect(partial).not.toEqual(read(clean));
    flaky.failOn(null);
    await run(flaky, lab);
    expect(read(flaky)).toEqual(read(clean));
    expect(flaky.destroyedFormulas).toBe(0);
  });
  it("preflight com drift estrutural bloqueia toda escrita", async () => {
    const drifted = createMemorySandbox({
      spreadsheetId: ID,
      kind: "sandbox",
      structure: (() => {
        const copy = structuredClone(structure) as unknown as {
          sheets: { name: string; headers: string[] }[];
        };
        copy.sheets.find((s) => s.name === "Dívidas")!.headers[7] = "Valor";
        return copy as never;
      })(),
    });
    const error = await run(drifted, generateLab("basic")).catch(
      (e) => e as ResetFailure,
    );
    expect((error as ResetFailure).code).toBe("preflight_failed");
    expect((error as ResetFailure).detail).toContain(
      "Dívidas:headers:header_changed",
    );
    expect(drifted.calls).toEqual([]);
  });
  it("regressão do defeito original: escrever sobre coluna automática destrói a fórmula e é detectado", async () => {
    const b = box();
    await b.write(ID, "'Dívidas'!K2:K2", [[3139.1]]); // o plano antigo fazia isso
    expect(b.destroyedFormulas).toBe(1);
    const error = await run(b, generateLab("basic")).catch(
      (e) => e as ResetFailure,
    );
    expect((error as ResetFailure).detail).toContain(
      "Dívidas:formulas:rule_missing",
    );
    expect(b.calls).toHaveLength(1); // só a chamada de teste; o reset não escreveu nada
  });
  it("pós-verificação detecta writer defeituoso que altera fórmulas", async () => {
    const real = box();
    const faulty: SheetWriter = {
      kind: real.kind,
      spreadsheetId: ID,
      readStructure: () => real.readStructure(),
      clear: (id, range) => real.clear(id, range.replace("A2:C", "D2:D")),
      write: real.write,
      writeFormulas: real.writeFormulas,
    };
    const lab = generateLab("basic");
    const error = await executeReset(
      await grant(buildResetPlan(structure, lab.tables)),
      faulty,
    ).catch((e) => e as ResetFailure);
    expect((error as ResetFailure).code).toBe("postflight_drift");
  });
  it("restaura fórmulas ancoradas ausentes e informa as irrestauráveis", async () => {
    const b = box();
    await b.write(ID, "'Dívidas'!K2:K2", [["x"]]);
    const observed = await b.readStructure();
    const { steps, unrestorable } = buildRestorePlan(structure, observed);
    expect(unrestorable).toEqual([]);
    expect(steps).toHaveLength(1);
    expect(steps[0]).toMatchObject({
      action: "formula",
      range: "'Dívidas'!K2:K2",
    });
    await executeReset(await grant(steps), b);
    const byColumn = async (x: ReturnType<typeof box>) =>
      (await x.readStructure()).sheets
        .find((sh) => sh.name === "Dívidas")!
        .formulas!.map((f) => f)
        .sort((m, n) => m.column.localeCompare(n.column));
    expect(await byColumn(b)).toEqual(await byColumn(box()));
  });
  it("drift de fórmula fora das colunas restauradas bloqueia a restauração e é listado como irrestaurável", async () => {
    const b = box();
    await b.write(ID, "'Dívidas'!K2:K2", [["x"]]);
    await b.write(ID, "'Grupos de dívidas'!N2:N2", [["x"]]); // fórmula documentada sem "=": não restaurável
    const { steps, unrestorable } = buildRestorePlan(
      structure,
      await b.readStructure(),
    );
    expect(unrestorable).toEqual(["Grupos de dívidas!N"]);
    const error = await executeReset(await grant(steps), b).catch(
      (e) => e as ResetFailure,
    );
    expect((error as ResetFailure).code).toBe("preflight_failed");
    expect((error as ResetFailure).detail).toContain(
      "Grupos de dívidas:formulas:rule_missing",
    );
    expect(b.calls).toHaveLength(2); // só as duas escritas de preparação do teste
  });
  it("distingue recusa de ID de falha de E/S e marca falha no 1º passo como possivelmente parcial", async () => {
    const real = box();
    const writer: SheetWriter = {
      kind: real.kind,
      spreadsheetId: ID,
      readStructure: () => real.readStructure(),
      clear: () =>
        Promise.reject(
          Object.assign(new Error("x"), { code: "writer_id_mismatch" }),
        ),
      write: real.write,
      writeFormulas: real.writeFormulas,
    };
    const lab = generateLab("basic");
    const error = (await executeReset(
      await grant(buildResetPlan(structure, lab.tables)),
      writer,
    ).catch((e) => e)) as ResetFailure;
    expect(error).toMatchObject({
      code: "step_failed",
      completed: 0,
      partial: true,
      detail: ["writer_id_mismatch"],
    });
  });
  it("o caminho mock local funciona com manifesto parcial e declara a cobertura parcial", async () => {
    const documented = buildStructureManifest();
    const mockBox = createMemorySandbox({ structure: documented });
    const lab = generateLab("basic");
    const mockGrant = await authorizeReset({
      target: resolveLabTarget(),
      steps: buildResetPlan(documented, lab.tables),
      manifest: documented,
    });
    const result = await executeReset(mockGrant, mockBox);
    expect(result).toMatchObject({
      spreadsheetId: "mock:local",
      coverage: "partial",
    });
    expect(mockBox.readTable("Pessoas")).toHaveLength(
      lab.tables["Pessoas"].length,
    );
    // O mesmo manifesto parcial jamais autoriza um reset real.
    await expect(
      authorizeReset({
        target: resolveLabTarget(config),
        steps: buildResetPlan(documented, lab.tables),
        manifest: documented,
        config,
        operator,
      }),
    ).rejects.toThrow("manifest_incomplete");
  });
  it("sandbox real exige captura independente: o manifesto copiado não satisfaz o preflight", async () => {
    const lookalike: SheetWriter = {
      ...box(),
      readStructure: async () => structure, // cópia do esperado, sem rastro de captura distinto
    } as SheetWriter;
    const lab = generateLab("basic");
    const g = await grant(buildResetPlan(structure, lab.tables));
    const error = await executeReset(g, lookalike).catch(
      (e) => e as ResetFailure,
    );
    expect((error as ResetFailure).detail).toContain(
      "*:provenance:not_independent",
    );
  });
});
