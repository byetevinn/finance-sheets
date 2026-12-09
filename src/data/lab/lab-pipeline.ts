import { authorizeReset } from "./lab-authorization";
import { parseStructureCaptureText, serializeStructure } from "./lab-capture";
import { compareStructure } from "./lab-compare";
import { resolveLabTarget } from "./lab-environment";
import { createMemorySandbox } from "./lab-memory-sandbox";
import { executeReset } from "./lab-reset";
import { buildResetPlan } from "./lab-reset-plan";
import { reconcile } from "./lab-reconcile";
import { generateLab, type LabScenario } from "./lab-seeds";
import { buildSyntheticStructure } from "./lab-synthetic-structure";
import { assembleSnapshot } from "../sheets/assemble-snapshot";
import { sheetSchemas } from "../sheets/schema";

/**
 * Laboratório de ponta a ponta LOCAL (#162/#163/#164): gera o cenário, faz o reset seguro duas
 * vezes numa sandbox sintética em memória (mock), captura e reimporta a estrutura, compara,
 * lê pelo adaptador de produção e concilia com o oráculo. Evidência `synthetic-local`: NÃO prova
 * recálculo do Google nem leitura pela API real (N2, exigem sandbox autorizada).
 */
export type LabRunReport = {
  evidence: "synthetic-local";
  target: string;
  scenario: LabScenario;
  seed: number;
  reset: {
    steps: number;
    cells: number;
    idempotent: boolean;
    formulasDestroyed: number;
  };
  structure: {
    errors: number;
    notVerified: number;
    independent: boolean;
    equivalent: boolean;
  };
  reconciliation: string[];
  ok: boolean;
  notProven: string[];
};

export async function runLocalLab(
  options: { scenario?: LabScenario; seed?: number; volume?: number } = {},
): Promise<LabRunReport> {
  const scenario = options.scenario ?? "complete";
  const lab = generateLab(scenario, options);
  const structure = buildSyntheticStructure();
  const target = resolveLabTarget();
  const box = createMemorySandbox({ structure });
  const steps = buildResetPlan(structure, lab.tables);
  const readAll = () =>
    Object.fromEntries(
      structure.sheets
        .filter((s) => s.operational)
        .map((s) => [s.name, box.readTable(s.name)]),
    );
  const first = await executeReset(
    await authorizeReset({ target, steps, manifest: structure }),
    box,
  );
  const afterFirst = JSON.stringify(readAll());
  await executeReset(
    await authorizeReset({ target, steps, manifest: structure }),
    box,
  );
  const idempotent = JSON.stringify(readAll()) === afterFirst;
  // Mock do recálculo: as colunas automáticas vêm do renderizador, não do Google.
  box.materialize(lab.tables);
  const observed = parseStructureCaptureText(
    serializeStructure(await box.readStructure()),
  );
  const drift = compareStructure(structure, observed);
  const snapshot = assembleSnapshot(
    sheetSchemas.map((s) => ({
      key: s.key,
      sheet: s.name,
      ok: true as const,
      rows: box.readTable(s.name),
    })),
  );
  const reconciliation = reconcile(snapshot, lab.oracle);
  const errors = drift.drifts.filter((d) => d.severity === "error").length;
  return {
    evidence: "synthetic-local",
    target: target.label,
    scenario,
    seed: lab.seed,
    reset: {
      steps: first.steps,
      cells: first.cells,
      idempotent,
      formulasDestroyed: box.destroyedFormulas,
    },
    structure: {
      errors,
      notVerified: drift.notVerified.length,
      independent: drift.independent,
      equivalent: drift.equivalent,
    },
    reconciliation,
    ok:
      idempotent &&
      errors === 0 &&
      box.destroyedFormulas === 0 &&
      reconciliation.length === 0 &&
      drift.equivalent,
    notProven: [
      "recálculo de fórmulas pelo Google",
      "leitura via API real",
      "paridade com a planilha real (estrutura é sintética)",
    ],
  };
}
