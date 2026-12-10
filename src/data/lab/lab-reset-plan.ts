import { READ_LIMITS } from "../sheets/read-sheet-values";
import {
  columnIndex,
  columnLetter,
  isAutoHeader,
  type FormulaSpec,
  type SheetStructure,
  type StructureManifest,
} from "./lab-manifest";
import { inputRunsOf, ProtectionError } from "./lab-protection";

/**
 * Plano de reset (#162): SOMENTE colunas de entrada (cabeçalho sem "(auto)", dentro do contrato).
 * Colunas automáticas, fórmulas, cabeçalhos e áreas auxiliares (ex.: Grupos Q:X) nunca são
 * limpos nem escritos. O plano é determinístico e idempotente: limpar e regravar as mesmas
 * colunas de entrada duas vezes leva ao mesmo estado.
 */
export type Cell = string | number | boolean | null;
export type ResetStep =
  | { action: "clear"; sheet: string; range: string }
  | {
      action: "write";
      sheet: string;
      range: string;
      values: readonly (readonly Cell[])[];
    }
  /** Restauração de fórmula comprovada no manifesto, apenas em coluna automática. */
  | {
      action: "formula";
      sheet: string;
      range: string;
      values: readonly (readonly string[])[];
    };

export const MAX_STEPS = 2000;
export const MAX_TEXT = 50000;
const quote = (sheet: string) => `'${sheet.replaceAll("'", "''")}'`;
const RANGE = /^'((?:[^']|'')+)'!([A-Z]{1,3})(\d+):([A-Z]{1,3})(\d+)$/;

export type ParsedRange = {
  sheet: string;
  c1: number;
  r1: number;
  c2: number;
  r2: number;
};
export function parseRange(range: string): ParsedRange | null {
  const match = RANGE.exec(range);
  if (!match) return null;
  const parsed = {
    sheet: match[1].replaceAll("''", "'"),
    c1: columnIndex(match[2]),
    r1: Number(match[3]),
    c2: columnIndex(match[4]),
    r2: Number(match[5]),
  };
  return parsed.c1 <= parsed.c2 && parsed.r1 <= parsed.r2 ? parsed : null;
}

export const maxRows = (sheet: SheetStructure) =>
  Math.min(sheet.grid?.rows ?? READ_LIMITS.rows, READ_LIMITS.rows);
/** Abas operacionais com cabeçalho e limite canônico conhecidos (as únicas que o plano pode tocar). */
export const operational = (manifest: StructureManifest) =>
  manifest.sheets.filter((s) => s.operational && s.headers && s.end);
/** Toda aba operacional precisa de estrutura conhecida: nada é omitido silenciosamente. */
function requireKnown(manifest: StructureManifest) {
  for (const sheet of manifest.sheets)
    if (sheet.operational && (!sheet.headers || !sheet.end))
      throw new ProtectionError("contract_width_unknown", sheet.name);
}

export function buildResetPlan(
  manifest: StructureManifest,
  tables: Record<string, readonly (readonly unknown[])[]> = {},
): ResetStep[] {
  const steps: ResetStep[] = [];
  requireKnown(manifest);
  for (const sheet of operational(manifest)) {
    const rows = (tables[sheet.name] ?? []).slice(1);
    const limit = maxRows(sheet);
    if (rows.length > limit - 1) throw new Error("plan_exceeds_grid");
    const name = quote(sheet.name);
    const runs = inputRunsOf(sheet);
    for (const [from, to] of runs)
      steps.push({
        action: "clear",
        sheet: sheet.name,
        range: `${name}!${columnLetter(from)}2:${columnLetter(to)}${limit}`,
      });
    if (rows.length)
      for (const [from, to] of runs)
        steps.push({
          action: "write",
          sheet: sheet.name,
          range: `${name}!${columnLetter(from)}2:${columnLetter(to)}${rows.length + 1}`,
          values: rows.map((row) =>
            Array.from({ length: to - from + 1 }, (_, i) => {
              const value = row[from + i];
              return value === undefined ? "" : (value as Cell);
            }),
          ),
        });
  }
  return steps;
}

/** Restauração de fórmulas ausentes/alteradas, só com fórmula E intervalo comprovados. */
export function buildRestorePlan(
  expected: StructureManifest,
  observed: StructureManifest,
): { steps: ResetStep[]; unrestorable: string[] } {
  const steps: ResetStep[] = [];
  const unrestorable: string[] = [];
  for (const want of operational(expected)) {
    const have = observed.sheets.find((s) => s.name === want.name);
    // Contagem e 1ª ocorrência por coluna, uma vez por aba (fórmulas por linha: milhares de regras).
    const index = (rules: readonly FormulaSpec[] | null | undefined) => {
      const map = new Map<string, { first: FormulaSpec; count: number }>();
      for (const f of rules ?? []) {
        const entry = map.get(f.column);
        if (entry) entry.count++;
        else map.set(f.column, { first: f, count: 1 });
      }
      return map;
    };
    const wanted = index(want.formulas);
    const seen = index(have?.formulas);
    // Regra idêntica (coluna, intervalo e texto) já presente: fórmulas por linha casam uma a uma.
    const exact = new Set(
      (have?.formulas ?? []).map((f) => `${f.column}|${f.range}|${f.formula}`),
    );
    for (const rule of want.formulas ?? []) {
      if (exact.has(`${rule.column}|${rule.range}|${rule.formula}`)) continue;
      const found = seen.get(rule.column)?.first;
      if (found && found.formula === rule.formula) continue;
      const rows = /^(\d+):(\d+)$/.exec(rule.range ?? "");
      const ambiguous =
        wanted.get(rule.column)!.count > 1 ||
        (seen.get(rule.column)?.count ?? 0) > 1 ||
        !isAutoHeader(want.headers![columnIndex(rule.column)] ?? "");
      // Só fórmulas ancoradas em uma célula (ex.: ARRAYFORMULA, intervalo `2:2`): fórmulas por linha
      // exigiriam traduzir referências relativas, o que seria inferir estrutura.
      if (
        ambiguous ||
        !rows ||
        rows[1] !== rows[2] ||
        !rule.formula.startsWith("=")
      ) {
        unrestorable.push(`${want.name}!${rule.column}`);
        continue;
      }
      steps.push({
        action: "formula",
        sheet: want.name,
        range: `${quote(want.name)}!${rule.column}${rows[1]}:${rule.column}${rows[1]}`,
        values: [[rule.formula]],
      });
    }
  }
  return { steps, unrestorable };
}
