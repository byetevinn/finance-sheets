import { READ_LIMITS } from "../sheets/read-sheet-values";
import { columnLetter, type StructureManifest } from "./lab-manifest";
import {
  contractWidth,
  guardOf,
  protectionOf,
  type ColumnGuard,
} from "./lab-protection";
import {
  MAX_STEPS,
  MAX_TEXT,
  maxRows,
  operational,
  parseRange,
  type ParsedRange,
  type ResetStep,
} from "./lab-reset-plan";

const REASON_CODE = {
  contract_limit: "plan_columns",
  auto: "plan_auto_column",
  formula: "plan_formula_column",
  auxiliary: "plan_auxiliary_column",
} as const;

function blocked(guard: ColumnGuard, from: number, to: number): string | null {
  for (let c = from; c <= to; c++) {
    const reason = protectionOf(guard, c);
    if (reason) return REASON_CODE[reason];
  }
  return null;
}

function validCell(value: unknown): boolean {
  if (typeof value === "number") return Number.isFinite(value);
  if (typeof value === "string")
    return value.length <= MAX_TEXT && !/^[=+\-@]/.test(value);
  return value === null || typeof value === "boolean";
}
/** `plan_shape` (dimensões) ou `plan_value` (conteúdo inseguro); null se válido. */
function checkValues(values: unknown, height: number, width: number) {
  if (
    !Array.isArray(values) ||
    values.length !== height ||
    !values.every((row) => Array.isArray(row) && row.length === width)
  )
    return "plan_shape";
  return (values as unknown[][]).every((row) => row.every(validCell))
    ? null
    : "plan_value";
}

/**
 * Valida o plano INTEIRO antes de qualquer chamada. Retorna o código da 1ª violação ou null.
 * `observed` (preflight): revalida cada operação contra a estrutura realmente observada
 * (cabeçalhos na posição, fórmulas capturadas, auxiliares, grade). O limite canônico vem sempre
 * do contrato esperado; a observação nunca o amplia.
 */
export function validateResetPlan(
  steps: readonly ResetStep[],
  expected: StructureManifest,
  observed?: StructureManifest,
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
    const sheet = operational(expected).find((s) => s.name === step.sheet);
    if (!sheet) return "plan_sheet";
    const seen = observed?.sheets.filter((s) => s.name === step.sheet);
    if (seen && seen.length !== 1) return "plan_sheet";
    const found = seen?.[0];
    const width = contractWidth(sheet);
    const rows = Math.min(
      maxRows(sheet),
      found?.grid ? found.grid.rows : Infinity,
    );
    if (range.r1 < 2 || range.r2 > rows) return "plan_rows";
    if (width < 0 || range.c2 >= width) return "plan_columns";
    if (found?.headers)
      for (let c = range.c1; c <= range.c2; c++)
        if (found.headers[c] !== sheet.headers![c]) return "plan_headers";
    const guards = [
      guardOf(sheet, width),
      ...(found ? [guardOf(found, width)] : []),
    ];
    const columns = range.c2 - range.c1 + 1;
    if (step.action === "formula") {
      const letter = columnLetter(range.c1);
      const rules = sheet.formulas?.filter((f) => f.column === letter) ?? [];
      const anchor = /^(\d+):\1$/.exec(rules[0]?.range ?? "");
      const values = (step as { values?: unknown }).values;
      const only =
        Array.isArray(values) &&
        values.length === 1 &&
        Array.isArray(values[0]) &&
        values[0].length === 1
          ? values[0][0]
          : undefined;
      if (
        columns !== 1 ||
        rules.length !== 1 ||
        !anchor ||
        range.r1 !== range.r2 ||
        range.r1 !== Number(anchor[1]) ||
        typeof only !== "string" ||
        !only.startsWith("=") ||
        only !== rules[0].formula ||
        guards.some((g) => protectionOf(g, range.c1) !== "auto")
      )
        return "plan_formula";
      continue;
    }
    for (const guard of guards) {
      const reason = blocked(guard, range.c1, range.c2);
      if (reason) return reason;
    }
    if (step.action === "clear") continue;
    const height = range.r2 - range.r1 + 1;
    const shape = checkValues(
      (step as { values?: unknown }).values,
      height,
      columns,
    );
    if (shape) return shape;
    cells += height * columns;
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
