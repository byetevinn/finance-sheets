import { READ_LIMITS } from "../sheets/read-sheet-values";
import { VOLUME_RECEIPTS_PER_DEBT, type LabScenario } from "./lab-model-build";

/**
 * Limites #81 do gerador (#163/F5). Tudo é validado ANTES de alocar o cenário: semente e volume
 * inteiros e finitos, linhas estimadas por tabela (com cabeçalho), colunas, células alocadas e
 * bytes. Nunca trunca: excedeu, rejeita. A grade do laboratório (5.000 linhas) é menor que o
 * limite de leitura (10.000) porque 14 abas × ~234 colunas alocadas precisam caber nas
 * 2.000.000 células do adaptador.
 */
export class LabLimitError extends Error {
  constructor(public readonly code: string) {
    super(`Lab limit: ${code}`);
    this.name = "LabLimitError";
  }
}
export const LAB_GRID_ROWS = 5000;
export const LAB_MAX_VOLUME = Math.floor(
  (LAB_GRID_ROWS - 1) / VOLUME_RECEIPTS_PER_DEBT,
);
export const LAB_SEED_MAX = 0xffffffff;
export const LAB_DEFAULT_VOLUME = 2000;
const SCENARIOS: readonly LabScenario[] = [
  "empty",
  "basic",
  "complete",
  "limits",
  "volume",
];

export function assertLabInputs(
  scenario: unknown,
  options: { seed?: number; volume?: number },
): { scenario: LabScenario; seed: number; volume: number } {
  if (!SCENARIOS.includes(scenario as LabScenario))
    throw new LabLimitError("unknown_scenario");
  const seed = options.seed ?? 1;
  const volume = options.volume ?? LAB_DEFAULT_VOLUME;
  if (!Number.isSafeInteger(seed) || seed < 0 || seed > LAB_SEED_MAX)
    throw new LabLimitError("invalid_seed");
  if (!Number.isSafeInteger(volume) || volume < 1)
    throw new LabLimitError("invalid_volume");
  if (volume > LAB_MAX_VOLUME)
    throw new LabLimitError("volume_exceeds_read_limits");
  return { scenario: scenario as LabScenario, seed, volume };
}

/** Maior nº de linhas (com cabeçalho) de qualquer tabela derivada, antes de gerar o cenário. */
export function estimateMaxRows(scenario: LabScenario, volume: number): number {
  return scenario === "volume" ? VOLUME_RECEIPTS_PER_DEBT * volume + 1 : 64;
}

/** Dimensões (linhas com cabeçalho × colunas) de cada tabela: base comum, sem alocar células. */
export function assertLabDimensions(
  dimensions: readonly { rows: number; columns: number }[],
): void {
  let cells = 0;
  for (const { rows, columns } of dimensions) {
    if (rows > LAB_GRID_ROWS || rows > READ_LIMITS.rows)
      throw new LabLimitError("rows_exceed_limit");
    if (columns > READ_LIMITS.columns)
      throw new LabLimitError("columns_exceed_limit");
    cells += rows * Math.max(1, columns);
  }
  if (cells > READ_LIMITS.cells) throw new LabLimitError("cells_exceed_limit");
}

/** Valida tabelas já geradas contra TODOS os limites de leitura; nunca trunca. */
export function assertLabTables(tables: Record<string, unknown[][]>): void {
  assertLabDimensions(
    Object.values(tables).map((rows) => ({
      rows: rows.length,
      columns: rows.reduce((max, row) => Math.max(max, row.length), 0),
    })),
  );
  if (
    new TextEncoder().encode(JSON.stringify(tables)).length > READ_LIMITS.bytes
  )
    throw new LabLimitError("bytes_exceed_limit");
}
