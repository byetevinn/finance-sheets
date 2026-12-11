import { assertLabInputs, assertLabTables } from "./lab-limits";
import { validateModel } from "./lab-model-validate";
import { buildModel, type LabScenario } from "./lab-model-build";
import type { LabModel, LabTables } from "./lab-model";
import { oracleOf, type LabOracle } from "./lab-oracle";
import { render } from "./lab-render";

export { mulberry32 } from "./lab-model-kit";
export type { LabScenario } from "./lab-model-build";
export type { LabTables } from "./lab-model";

/**
 * Gerador determinístico de cenários sintéticos (#163): mesmo cenário + seed (+ volume) => mesmas
 * tabelas. Valores em centavos no modelo; planilha recebe reais com 2 casas. O oráculo deriva do
 * modelo, nunca das linhas. Sem dados reais, sem Google; limites #81 validados antes e depois.
 */
export type LabCase = {
  scenario: LabScenario;
  seed: number;
  model: LabModel;
  tables: LabTables;
  oracle: LabOracle;
};

/** Renderiza e valida um modelo já construído (ex.: variante com saldo desconhecido). */
export function labFromModel(
  model: LabModel,
  scenario: LabScenario = "complete",
  seed = 0,
): LabCase {
  validateModel(model);
  const tables = render(model);
  assertLabTables(tables);
  return { scenario, seed, model, tables, oracle: oracleOf(model) };
}

export function generateLab(
  scenario: LabScenario,
  options: { seed?: number; volume?: number } = {},
): LabCase {
  const input = assertLabInputs(scenario, options);
  return {
    ...labFromModel(
      buildModel(input.scenario, input.seed, input.volume),
      scenario,
      input.seed,
    ),
  };
}
