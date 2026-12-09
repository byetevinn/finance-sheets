import { READ_LIMITS } from "../sheets/read-sheet-values";
import {
  columnIndex,
  columnLetter,
  inputRuns,
  isAutoHeader,
  type SheetStructure,
  type StructureManifest,
} from "./lab-manifest";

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

const maxRows = (sheet: SheetStructure) =>
  Math.min(sheet.grid?.rows ?? READ_LIMITS.rows, READ_LIMITS.rows);
const operational = (manifest: StructureManifest) =>
  manifest.sheets.filter((s) => s.operational && s.headers && s.end);

/** Separa uma tabela completa (com automáticas) em entradas e derivadas, por cabeçalho. */
export function splitTable(
  headers: readonly string[],
  rows: readonly (readonly unknown[])[],
) {
  const input = rows.map((row) =>
    headers.map((h, i) => (isAutoHeader(h) ? null : row[i])),
  );
  const derived = rows.map((row) =>
    headers.map((h, i) => (isAutoHeader(h) ? row[i] : null)),
  );
  return { input, derived };
}

export function buildResetPlan(
  manifest: StructureManifest,
  tables: Record<string, readonly (readonly unknown[])[]> = {},
): ResetStep[] {
  const steps: ResetStep[] = [];
  for (const sheet of operational(manifest)) {
    const headers = sheet.headers!;
    const rows = (tables[sheet.name] ?? []).slice(1);
    const limit = maxRows(sheet);
    if (rows.length > limit - 1) throw new Error("plan_exceeds_grid");
    const name = quote(sheet.name);
    const runs = inputRuns(headers);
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
    for (const rule of want.formulas ?? []) {
      const found = have?.formulas?.find((f) => f.column === rule.column);
      if (found && found.formula === rule.formula) continue;
      const rows = /^(\d+):(\d+)$/.exec(rule.range ?? "");
      // Só fórmulas ancoradas em uma célula (ex.: ARRAYFORMULA, intervalo `2:2`): fórmulas por linha
      // exigiriam traduzir referências relativas, o que seria inferir estrutura.
      if (!rows || rows[1] !== rows[2] || !rule.formula.startsWith("=")) {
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

/** Valida o plano INTEIRO antes de qualquer chamada. Retorna o código da 1ª violação ou null. */
export function validateResetPlan(
  steps: readonly ResetStep[],
  manifest: StructureManifest,
): string | null {
  if (!Array.isArray(steps) || steps.length === 0 || steps.length > MAX_STEPS)
    return "plan_size";
  let cells = 0;
  const writes: ParsedRange[] = [];
  for (const step of steps) {
    if (!step || !["clear", "write", "formula"].includes(step.action))
      return "plan_action";
    const range =
      typeof step.range === "string" ? parseRange(step.range) : null;
    if (!range || range.sheet !== step.sheet) return "plan_range";
    const sheet = operational(manifest).find((s) => s.name === step.sheet);
    if (!sheet) return "plan_sheet";
    const headers = sheet.headers!;
    if (range.r1 < 2 || range.r2 > maxRows(sheet)) return "plan_rows";
    if (range.c2 >= headers.length) return "plan_columns";
    const columns = Array.from(
      { length: range.c2 - range.c1 + 1 },
      (_, i) => range.c1 + i,
    );
    if (step.action === "formula") {
      const rule = sheet.formulas?.find(
        (f) => f.column === columnLetter(range.c1),
      );
      const value = (step as { values: unknown[][] }).values?.[0]?.[0];
      if (
        columns.length !== 1 ||
        !rule ||
        !isAutoHeader(headers[range.c1]) ||
        value !== rule.formula
      )
        return "plan_formula";
      continue;
    }
    if (columns.some((c) => isAutoHeader(headers[c])))
      return "plan_auto_column";
    if (step.action === "clear") continue;
    const values = step.values;
    const height = range.r2 - range.r1 + 1;
    const width = columns.length;
    if (!Array.isArray(values) || values.length !== height) return "plan_shape";
    for (const row of values) {
      if (!Array.isArray(row) || row.length !== width) return "plan_shape";
      for (const value of row) {
        if (
          typeof value === "number"
            ? !Number.isFinite(value)
            : typeof value === "string"
              ? value.length > MAX_TEXT || /^[=+@]/.test(value)
              : value !== null && typeof value !== "boolean"
        )
          return "plan_value";
      }
    }
    cells += height * width;
    if (cells > READ_LIMITS.cells) return "plan_cells";
    if (
      writes.some(
        (w) =>
          w.sheet === range.sheet &&
          w.c1 <= range.c2 &&
          range.c1 <= w.c2 &&
          w.r1 <= range.r2 &&
          range.r1 <= w.r2,
      )
    )
      return "plan_overlap";
    writes.push(range);
  }
  return null;
}
