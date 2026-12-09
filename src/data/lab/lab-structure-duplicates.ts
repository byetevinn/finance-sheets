import type { Drift } from "./lab-compare";
import type { StructureManifest } from "./lab-manifest";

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
      const columns = new Set<string>();
      for (const rule of rules ?? []) {
        if (columns.has(rule.column))
          drifts.push({
            sheet: sheet.name,
            aspect,
            code: "rule_duplicate",
            column: rule.column,
            severity: "error",
          });
        columns.add(rule.column);
      }
    }
  }
  return drifts;
}
