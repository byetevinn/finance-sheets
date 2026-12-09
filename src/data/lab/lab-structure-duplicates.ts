import type { Drift } from "./lab-compare";
import type { StructureManifest } from "./lab-manifest";

const bounds = (range?: string | null): [number, number] | null => {
  const match = /^(\d+):(\d+)$/.exec(range ?? "");
  return match ? [Number(match[1]), Number(match[2])] : null;
};
/** Mesma coluna: várias regras só coexistem com intervalos explícitos e disjuntos. */
function conflicts(
  a: { column: string; range?: string | null },
  b: { column: string; range?: string | null },
): boolean {
  if (a.column !== b.column) return false;
  const x = bounds(a.range);
  const y = bounds(b.range);
  return !x || !y || (x[0] <= y[1] && y[0] <= x[1]);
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
      const kept: { column: string; range?: string | null }[] = [];
      for (const rule of rules ?? []) {
        if (kept.some((other) => conflicts(other, rule)))
          drifts.push({
            sheet: sheet.name,
            aspect,
            code: "rule_duplicate",
            column: rule.column,
            severity: "error",
          });
        kept.push(rule);
      }
    }
  }
  return drifts;
}
