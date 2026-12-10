import type { Drift } from "./lab-compare";
import type { StructureManifest } from "./lab-manifest";

const bounds = (range?: string | null): [number, number] | null => {
  const match = /^(\d+):(\d+)$/.exec(range ?? "");
  return match ? [Number(match[1]), Number(match[2])] : null;
};
type Rule = { column: string; range?: string | null };
/**
 * Regras repetidas por coluna em O(n log n) (fórmulas por linha geram milhares de regras): numa
 * mesma coluna, regra sem intervalo explícito ou com intervalo sobreposto a outra é duplicada.
 * Devolve as regras sinalizadas (cada par conflitante sinaliza a regra posterior).
 */
function duplicates(rules: readonly Rule[]): Rule[] {
  const byColumn = new Map<string, Rule[]>();
  for (const rule of rules) {
    const list = byColumn.get(rule.column);
    if (list) list.push(rule);
    else byColumn.set(rule.column, [rule]);
  }
  const flagged: Rule[] = [];
  for (const list of byColumn.values()) {
    if (list.length < 2) continue;
    const ranged = list.filter((r) => bounds(r.range));
    flagged.push(
      ...list.filter((r) => !bounds(r.range)).slice(ranged.length ? 0 : 1),
    );
    const sorted = ranged
      .map((r) => ({ r, b: bounds(r.range)! }))
      .sort((x, y) => x.b[0] - y.b[0]);
    let reach = -1;
    for (const { r, b } of sorted) {
      if (b[0] <= reach) flagged.push(r);
      reach = Math.max(reach, b[1]);
    }
  }
  return flagged;
}
/** Duplicidades dentro de um mesmo manifesto: abas e regras por coluna (cabeçalhos: compareHeaders). */
export function findDuplicateStructure(manifest: StructureManifest): Drift[] {
  const drifts: Drift[] = [];
  const seen = new Set<string>();
  for (const sheet of manifest.sheets) {
    if (seen.has(sheet.name))
      drifts.push({
        sheet: sheet.name,
        aspect: "sheet",
        code: "duplicate_sheet",
        severity: "error",
      });
    seen.add(sheet.name);
    for (const [aspect, rules] of [
      ["formulas", sheet.formulas],
      ["validations", sheet.validations],
      ["formats", sheet.formats],
    ] as const) {
      for (const rule of duplicates(rules ?? []))
        drifts.push({
          sheet: sheet.name,
          aspect,
          code: "rule_duplicate",
          column: rule.column,
          severity: "error",
        });
    }
  }
  return drifts;
}
