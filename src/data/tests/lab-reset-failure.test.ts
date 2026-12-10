import { describe, expect, it } from "vitest";
import { authorizeReset } from "../lab/lab-authorization";
import { resolveLabTarget, type LabConfig } from "../lab/lab-environment";
import type { StructureManifest } from "../lab/lab-manifest";
import { createMemorySandbox } from "../lab/lab-memory-sandbox";
import { executeReset, ResetFailure, type SheetWriter } from "../lab/lab-reset";
import {
  buildResetPlan,
  buildRestorePlan,
  type ResetStep,
} from "../lab/lab-reset-plan";
import { generateLab } from "../lab/lab-seeds";
import { buildSyntheticStructure } from "../lab/lab-synthetic-structure";

const ID = "SYNTHETIC-sandbox-0001";
const PRIVATE_MARK = "SEGREDO-PRIVADO-123";
const config: LabConfig = {
  LAB_TARGET: "sandbox",
  LAB_SPREADSHEET_ID: ID,
  LAB_SANDBOX_CONFIRM: `sandbox:${ID}`,
  LAB_WRITE_AUTH: `write:${ID}`,
  LAB_SANDBOX_ALLOWLIST: ID,
  LAB_FORBIDDEN_IDS: "",
};
const structure = buildSyntheticStructure();
const plan = () => buildResetPlan(structure, generateLab("basic").tables);
const grant = (steps: ResetStep[] = plan()) =>
  authorizeReset({
    target: resolveLabTarget(config),
    steps,
    manifest: structure,
    config,
    operator: { ask: async () => ID },
  });
const box = (failOnCall?: number) =>
  createMemorySandbox({
    spreadsheetId: ID,
    kind: "sandbox",
    structure,
    failOnCall,
  });
/** Writer que delega ao em memória e controla a n-ésima leitura de estrutura. */
function wrap(
  real: ReturnType<typeof box>,
  onRead: (call: number) => Promise<StructureManifest>,
): SheetWriter {
  let reads = 0;
  return {
    kind: real.kind,
    spreadsheetId: ID,
    readStructure: async () => onRead(++reads),
    clear: real.clear,
    write: real.write,
    writeFormulas: real.writeFormulas,
  };
}
const leak = (failure: ResetFailure) =>
  JSON.stringify({ ...failure, message: failure.message });
const fails = async (real: SheetWriter, steps?: ResetStep[]) =>
  (await executeReset(await grant(steps), real).catch(
    (e) => e,
  )) as ResetFailure;

describe("F9 — falhas tipadas e sanitizadas em todas as fases", () => {
  it("falha de leitura ANTES de escrever não é parcial e não vaza a mensagem", async () => {
    const real = box();
    const writer = wrap(real, async () => {
      throw new Error(`falha com ${PRIVATE_MARK}`);
    });
    const failure = await fails(writer);
    expect(failure).toBeInstanceOf(ResetFailure);
    expect(failure).toMatchObject({
      code: "preflight_failed",
      completed: 0,
      partial: false,
      state: "unchanged",
      recovery: "none",
      detail: ["read_failed"],
    });
    expect(real.calls).toEqual([]);
    expect(leak(failure)).not.toContain(PRIVATE_MARK);
  });
  it("falha de análise (estrutura malformada) no preflight não escreve nada", async () => {
    const real = box();
    const writer = wrap(real, async () => ({ sheets: null }) as never);
    const failure = await fails(writer);
    expect(failure).toMatchObject({
      code: "preflight_failed",
      partial: false,
      detail: ["analysis_failed"],
    });
    expect(real.calls).toEqual([]);
  });
  for (const [name, call] of [
    ["no 1º passo", 1],
    ["em passo intermediário", 6],
  ] as const)
    it(`falha de escrita ${name} informa concluído/total e parcial`, async () => {
      const real = box(call);
      const steps = plan();
      const failure = await fails(real, steps);
      expect(failure).toMatchObject({
        code: "step_failed",
        completed: call - 1,
        total: steps.length,
        partial: true,
        state: "partial",
        recovery: "new_grant_required",
      });
      expect(failure.detail).toEqual(["write_error"]);
    });
  it("falha de leitura da pós-verificação (após todas as escritas) é não confirmada", async () => {
    const real = box();
    const steps = plan();
    const writer = wrap(real, async (call) => {
      if (call === 2) throw new Error(`falha com ${PRIVATE_MARK}`);
      return real.readStructure();
    });
    const failure = await fails(writer, steps);
    expect(failure).toMatchObject({
      code: "postflight_unverified",
      completed: steps.length,
      total: steps.length,
      partial: true,
      state: "unconfirmed",
      recovery: "new_grant_required",
      detail: ["verify_failed"],
    });
    expect(real.calls).toHaveLength(steps.length);
    expect(leak(failure)).not.toContain(PRIVATE_MARK);
  });
  it("falha de análise/comparação pós-escrita também é não confirmada, sem sucesso declarado", async () => {
    const real = box();
    const writer = wrap(real, async (call) =>
      call === 1 ? real.readStructure() : (null as never),
    );
    const failure = await fails(writer);
    expect(failure.code).toBe("postflight_unverified");
    expect(failure.partial).toBe(true);
  });
  it("código de causa da pós-verificação é preservado só se for um identificador seguro", async () => {
    const real = box();
    const writer = wrap(real, async (call) => {
      if (call === 2)
        throw Object.assign(new Error(PRIVATE_MARK), {
          code: "quota_exceeded",
        });
      return real.readStructure();
    });
    const failure = await fails(writer);
    expect(failure.detail).toEqual(["quota_exceeded"]);
    const odd = wrap(real, async (call) => {
      if (call === 2)
        throw Object.assign(new Error("x"), { code: PRIVATE_MARK });
      return real.readStructure();
    });
    expect((await fails(odd)).detail).toEqual(["verify_failed"]);
  });
  it("drift após a restauração é parcial e identificado", async () => {
    const real = box();
    await real.write(ID, "'Dívidas'!K2:K2", [["x"]]);
    const { steps } = buildRestorePlan(structure, await real.readStructure());
    const writer: SheetWriter = {
      kind: real.kind,
      spreadsheetId: ID,
      readStructure: () => real.readStructure(),
      clear: real.clear,
      write: real.write,
      writeFormulas: async () => undefined, // não restaura: o drift permanece
    };
    const failure = await fails(writer, steps);
    expect(failure).toMatchObject({
      code: "postflight_drift",
      completed: steps.length,
      partial: true,
      recovery: "new_grant_required",
    });
  });
  it("recuperação: a concessão consumida não serve; nova concessão conclui e é idempotente", async () => {
    const real = box();
    const first = await grant();
    const flaky = wrap(real, async (call) => {
      if (call === 2) throw new Error(PRIVATE_MARK);
      return real.readStructure();
    });
    const failure = (await executeReset(first, flaky).catch(
      (e) => e,
    )) as ResetFailure;
    expect(failure.code).toBe("postflight_unverified");
    await expect(executeReset(first, real)).rejects.toThrow("grant_consumed");
    const result = await executeReset(await grant(), real);
    expect(result.coverage).toBe("complete");
    const snapshot = JSON.stringify(real.readTable("Dívidas"));
    await executeReset(await grant(), real);
    expect(JSON.stringify(real.readTable("Dívidas"))).toBe(snapshot);
    expect(real.destroyedFormulas).toBe(0);
  });
});
