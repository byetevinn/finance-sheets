import type { Drift, StructureManifest } from "./lab-structure";

export function findDuplicateStructure(
  expected: StructureManifest,
  actual: StructureManifest,
): Drift[] {
  const drifts: Drift[] = [];
  const add = (item: Drift) => drifts.push(item);
  for (const manifest of [expected, actual]) {
    const seen = new Set<string>();
    for (const sheet of manifest.sheets) {
      if (seen.has(sheet.name))
        add({
          sheet: sheet.name,
          aspect: "sheet",
          code: "duplicate_sheet",
          severity: "error",
        });
      seen.add(sheet.name);
      for (const [aspect, rules] of [
        ["formulas", sheet.formulas],
        ["validations", sheet.validations],
      ] as const) {
        const columns = new Set<string>();
        for (const rule of rules ?? []) {
          if (columns.has(rule.column))
            add({
              sheet: sheet.name,
              aspect,
              code:
                aspect === "formulas"
                  ? "formula_duplicate"
                  : "validation_duplicate",
              column: rule.column,
              severity: "error",
            });
          columns.add(rule.column);
        }
      }
    }
  }
  return drifts;
}
