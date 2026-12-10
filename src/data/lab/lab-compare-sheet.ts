import type { Drift, Aspect, NotVerified } from "./lab-compare";
import {
  columnIndex,
  columnLetter,
  type AuxiliaryArea,
  type SheetStructure,
} from "./lab-manifest";

function auxiliaryColumns(area: AuxiliaryArea): [number, number] | null {
  const match = /^([A-Z]+)1:([A-Z]+)1$/.exec(area.range);
  return match ? [columnIndex(match[1]), columnIndex(match[2])] : null;
}

export type Ctx = {
  drifts: Drift[];
  notVerified: NotVerified[];
  add: (
    item: Omit<Drift, "severity"> & { severity?: Drift["severity"] },
  ) => void;
  unknown: (sheet: SheetStructure | null, aspect: Aspect) => void;
};

type Rule = { column: string; range?: string | null };
/** `unknown` = igualdade não demonstrável (opção ausente num dos lados). */
export type Same = boolean | "unknown";
/**
 * Compara regras por coluna. Uma regra por lado: conteúdo + intervalo. Várias regras na mesma
 * coluna (lacunas, intervalos distintos): pareadas por intervalo explícito; sem intervalo
 * conhecido não há pareamento (intervalos não verificados). Regra sem par é ausente/extra.
 */
export function compareRules<T extends Rule>(
  ctx: Ctx,
  sheet: SheetStructure,
  aspect: "formulas" | "validations" | "formats",
  want: readonly T[] | null,
  have: readonly T[] | null,
  same: (a: T, b: T) => Same,
) {
  if (!want || !have) return ctx.unknown(sheet, aspect);
  const add = (
    code: "rule_missing" | "rule_changed" | "rule_extra",
    column: string,
  ) => ctx.add({ sheet: sheet.name, aspect, code, column });
  const check = (a: T, b: T) => {
    const result = same(a, b);
    if (result === "unknown") ctx.unknown(sheet, aspect);
    else if (!result) add("rule_changed", a.column);
  };
  // Agrupa uma vez (fórmulas por linha geram milhares de regras): O(n), sem filtros por coluna.
  const group = (rules: readonly T[]) => {
    const map = new Map<string, T[]>();
    for (const r of rules) {
      const list = map.get(r.column);
      if (list) list.push(r);
      else map.set(r.column, [r]);
    }
    return map;
  };
  const wanted = group(want);
  const seen = group(have);
  for (const column of new Set([...wanted.keys(), ...seen.keys()])) {
    const w = wanted.get(column) ?? [];
    const h = seen.get(column) ?? [];
    if (!h.length) w.forEach(() => add("rule_missing", column));
    else if (!w.length) h.forEach(() => add("rule_extra", column));
    else if (w.length === 1 && h.length === 1) {
      check(w[0], h[0]);
      if (!w[0].range || !h[0].range) ctx.unknown(sheet, "ranges");
      else if (w[0].range !== h[0].range)
        ctx.add({
          sheet: sheet.name,
          aspect: "ranges",
          code: "range_changed",
          column,
        });
    } else if ([...w, ...h].some((r) => !r.range)) ctx.unknown(sheet, "ranges");
    else {
      // Pareamento por intervalo exato em O(n): cada regra observada serve a um único par.
      const free = new Map<string, T[]>();
      for (const r of h) {
        const list = free.get(r.range!);
        if (list) list.push(r);
        else free.set(r.range!, [r]);
      }
      for (const rule of w) {
        const pair = free.get(rule.range!)?.shift();
        if (!pair) add("rule_missing", column);
        else check(rule, pair);
      }
      for (const rest of free.values())
        rest.forEach(() => add("rule_extra", column));
    }
  }
}

export function compareHeaders(
  ctx: Ctx,
  want: SheetStructure,
  have: SheetStructure,
) {
  if (!want.headers || !have.headers) return ctx.unknown(want, "headers");
  // Duplicidade só importa dentro do intervalo do contrato (a área auxiliar repete rótulos, ex.: "ID pessoa").
  // Numa captura real os cabeçalhos já incluem a área auxiliar: o limite é onde ela começa.
  const limit = Math.min(
    want.headers.length,
    ...[...(want.auxiliary ?? []), ...(have.auxiliary ?? [])].flatMap(
      (area) => auxiliaryColumns(area)?.[0] ?? [],
    ),
  );
  const seen = new Set<string>();
  have.headers.slice(0, limit).forEach((header, index) => {
    if (header && seen.has(header))
      ctx.add({
        sheet: want.name,
        aspect: "headers",
        code: "header_duplicate",
        column: columnLetter(index),
      });
    seen.add(header);
  });
  want.headers.forEach((header, index) => {
    const found = have.headers![index];
    const column = columnLetter(index);
    if (found === undefined)
      ctx.add({
        sheet: want.name,
        aspect: "headers",
        code: "header_missing",
        column,
      });
    else if (found !== header)
      ctx.add({
        sheet: want.name,
        aspect: "headers",
        code: "header_changed",
        column,
      });
  });
  const covered = new Set<number>();
  for (const area of want.auxiliary ?? []) {
    const cols = auxiliaryColumns(area);
    if (!cols) {
      ctx.add({
        sheet: want.name,
        aspect: "auxiliary",
        code: "auxiliary_changed",
      });
      continue;
    }
    for (let i = cols[0]; i <= cols[1]; i++) covered.add(i);
    const seen = have.headers.slice(cols[0], cols[1] + 1);
    if (seen.length === 0)
      ctx.add({
        sheet: want.name,
        aspect: "auxiliary",
        code: "auxiliary_missing",
        column: area.range,
      });
    else if (seen.join("\u0000") !== area.headers.join("\u0000"))
      ctx.add({
        sheet: want.name,
        aspect: "auxiliary",
        code: "auxiliary_changed",
        column: area.range,
      });
  }
  const extras = have.headers
    .map((_, index) => index)
    .filter((index) => index >= want.headers!.length && !covered.has(index));
  if (extras.length) {
    const column = columnLetter(extras[0]);
    // Área auxiliar conhecida (inclusive "nenhuma") torna o excedente uma divergência; sem esse
    // conhecimento ele é compatível com o adaptador, porém não classificável (não verificado).
    if (want.auxiliary)
      ctx.add({
        sheet: want.name,
        aspect: "auxiliary",
        code: "auxiliary_changed",
        column,
      });
    else {
      ctx.unknown(want, "auxiliary");
      ctx.add({
        sheet: want.name,
        aspect: "headers",
        code: "header_extra",
        column,
        severity: "info",
      });
    }
  }
}

export function compareGrid(
  ctx: Ctx,
  want: SheetStructure,
  have: SheetStructure,
) {
  if (!have.grid) return ctx.unknown(want, "ranges");
  const needColumns = want.end ? columnIndex(want.end) + 1 : 0;
  const rows = want.grid?.rows ?? 0;
  const columns = Math.max(want.grid?.columns ?? 0, needColumns);
  if (have.grid.rows < rows || have.grid.columns < columns)
    ctx.add({ sheet: want.name, aspect: "ranges", code: "grid_too_small" });
  if (!want.grid) ctx.unknown(want, "ranges");
}
