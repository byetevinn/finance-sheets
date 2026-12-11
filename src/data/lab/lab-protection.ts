import { columnIndex, isAutoHeader, type SheetStructure } from "./lab-manifest";

/**
 * Proteção de colunas do reset (#162/F7). Uma coluna é PROTEGIDA (nunca limpa nem escrita) se
 * qualquer uma das condições valer, independentemente do sufixo "(auto)" e da ordem dos cabeçalhos:
 * cabeçalho automático, fórmula declarada/capturada (em qualquer intervalo: arrays se espalham),
 * área auxiliar declarada ou posição fora do limite canônico (`end`/cabeçalhos do contrato).
 * Entrada = coluna dentro do contrato que NÃO é protegida. Fórmula em coluna de entrada esperada
 * é conflito (bloqueia antes de qualquer escrita): nunca se omite silenciosamente uma entrada.
 */
export type ColumnGuard = {
  /** Colunas (base 0) dentro do contrato, ou -1 quando o limite canônico é indeterminado. */
  width: number;
  auto: ReadonlySet<number>;
  formula: ReadonlySet<number>;
  auxiliary: ReadonlySet<number>;
};

/** Largura canônica: cabeçalhos do contrato limitados por `end`; `end` incoerente é indeterminado. */
export function contractWidth(expected: SheetStructure): number {
  if (!expected.headers || !expected.end) return -1;
  const byEnd = columnIndex(expected.end) + 1;
  return byEnd === expected.headers.length ? byEnd : -1;
}

function auxiliaryColumns(sheet: SheetStructure): Set<number> {
  const out = new Set<number>();
  for (const area of sheet.auxiliary ?? []) {
    const match = /^([A-Z]+)\d+:([A-Z]+)\d+$/.exec(area.range);
    if (!match) continue;
    for (let c = columnIndex(match[1]); c <= columnIndex(match[2]); c++)
      out.add(c);
  }
  return out;
}

/** Guarda de uma estrutura (esperada ou observada) relativa à largura canônica do contrato. */
export function guardOf(sheet: SheetStructure, width: number): ColumnGuard {
  const headers = sheet.headers ?? [];
  const auto = new Set<number>();
  headers.forEach((header, index) => {
    if (isAutoHeader(header)) auto.add(index);
  });
  return {
    width,
    auto,
    formula: new Set((sheet.formulas ?? []).map((f) => columnIndex(f.column))),
    auxiliary: auxiliaryColumns(sheet),
  };
}

/** Motivo da proteção de uma coluna (ou null se é entrada válida). */
export function protectionOf(
  guard: ColumnGuard,
  column: number,
): "contract_limit" | "auto" | "formula" | "auxiliary" | null {
  if (guard.width < 0 || column >= guard.width) return "contract_limit";
  if (guard.auto.has(column)) return "auto";
  if (guard.formula.has(column)) return "formula";
  if (guard.auxiliary.has(column)) return "auxiliary";
  return null;
}

/**
 * Colunas de entrada contíguas [início, fim] (base 0). Lança `input_column_conflict` se uma
 * fórmula/auxiliar declarada recai sobre coluna que o contrato define como entrada, e
 * `contract_width_unknown` se o limite canônico não pode ser provado.
 */
export function inputRunsOf(
  sheet: SheetStructure,
  /** Estruturas capturadas da mesma aba: largura/cabeçalhos seguem `sheet` (contrato); elas só acrescentam proteções. */
  seen: readonly SheetStructure[] = [],
): [number, number][] {
  const width = contractWidth(sheet);
  if (width < 0)
    throw new ProtectionError("contract_width_unknown", sheet.name);
  const guard = guardOf(sheet, width);
  const others = seen.map((s) => guardOf(s, width));
  const runs: [number, number][] = [];
  for (let c = 0; c < width; c++) {
    const reason = protectionOf(guard, c);
    if (reason === "auto") continue;
    if (reason || others.some((g) => protectionOf(g, c)))
      throw new ProtectionError("input_column_conflict", sheet.name);
    const last = runs[runs.length - 1];
    if (last && last[1] === c - 1) last[1] = c;
    else runs.push([c, c]);
  }
  return runs;
}

export class ProtectionError extends Error {
  constructor(
    public readonly code: "input_column_conflict" | "contract_width_unknown",
    public readonly sheet: string,
  ) {
    super(`Lab reset blocked: ${code}`);
    this.name = "ProtectionError";
  }
}
