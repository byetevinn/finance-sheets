import {
  compareGrid,
  compareHeaders,
  compareRules,
  type Ctx,
  type Same,
} from "./lab-compare-sheet";
import type { StructureManifest, ValidationSpec } from "./lab-manifest";
import { findDuplicateStructure } from "./lab-structure-duplicates";

/**
 * Comparação estrutural (#162). Princípios: desconhecido (`null`) em QUALQUER lado nunca é
 * equivalente (vira `notVerified`); vazio (`[]`) é diferente de desconhecido; uma cópia do
 * manifesto esperado não é observação independente; extras e duplicidades são divergências.
 */
export type Aspect =
  | "sheet"
  | "headers"
  | "formulas"
  | "validations"
  | "formats"
  | "ranges"
  | "auxiliary"
  | "locale"
  | "timeZone"
  | "provenance";
export type Drift = {
  sheet: string | null;
  aspect: Aspect;
  code:
    | "missing_sheet"
    | "extra_sheet"
    | "duplicate_sheet"
    | "header_changed"
    | "header_missing"
    | "header_extra"
    | "header_duplicate"
    | "rule_missing"
    | "rule_changed"
    | "rule_extra"
    | "rule_duplicate"
    | "range_changed"
    | "auxiliary_missing"
    | "auxiliary_changed"
    | "grid_too_small"
    | "value_changed";
  column?: string;
  /** Cabeçalhos extras são compatíveis com o adaptador; demais divergências bloqueiam. */
  severity: "error" | "info";
};
export type NotVerified = {
  sheet: string | null;
  aspect: Aspect;
  operational: boolean;
};
export type DriftReport = {
  drifts: Drift[];
  /** Aspectos que um dos lados não forneceu: NÃO verificados, nunca "iguais". */
  notVerified: NotVerified[];
  /** `false` quando o observado é cópia/derivado do esperado ou não é uma captura. */
  independent: boolean;
  /** Sem erro, sem pendência e independente (apresentação incluída). */
  equivalent: boolean;
  /** Suficiente para reset: operacionais verificadas, sem erro, independente. */
  resetReady: boolean;
};

/** Condição e operandos exatos; opções só se especificadas pelo esperado (ausente no observado = desconhecido). */
function sameValidation(a: ValidationSpec, b: ValidationSpec): Same {
  if (
    a.condition !== b.condition ||
    a.values.length !== b.values.length ||
    a.values.some((value, i) => value !== b.values[i])
  )
    return false;
  let result: Same = true;
  for (const key of ["strict", "showCustomUi"] as const) {
    if (a[key] === undefined) continue;
    if (b[key] === undefined) result = "unknown";
    else if (a[key] !== b[key]) return false;
  }
  return result;
}

const errors = (drifts: Drift[]) =>
  drifts.filter((d) => d.severity === "error");

export function isIndependent(
  expected: StructureManifest,
  observed: StructureManifest,
): boolean {
  if (observed === expected || observed.provenance.kind !== "capture")
    return false;
  return !(
    expected.provenance.kind === "capture" &&
    expected.provenance.label === observed.provenance.label
  );
}

/** Compara a estrutura esperada com a observada (ex.: captura sanitizada da sandbox). */
export function compareStructure(
  expected: StructureManifest,
  observed: StructureManifest,
): DriftReport {
  const drifts: Drift[] = [];
  const notVerified: NotVerified[] = [];
  const ctx: Ctx = {
    drifts,
    notVerified,
    add: (item) => drifts.push({ severity: "error", ...item }),
    unknown: (sheet, aspect) => {
      if (
        sheet &&
        !sheet.operational &&
        (aspect === "headers" || aspect === "auxiliary" || aspect === "ranges")
      )
        return; // apresentação não tem tabela: só fórmulas/validações/formatos contam
      const entry = {
        sheet: sheet?.name ?? null,
        aspect,
        operational: sheet?.operational ?? true,
      };
      if (
        !notVerified.some((i) => i.sheet === entry.sheet && i.aspect === aspect)
      )
        notVerified.push(entry);
    },
  };
  const independent = isIndependent(expected, observed);
  if (!independent)
    ctx.add({
      sheet: null,
      aspect: "provenance",
      code: "value_changed",
      severity: "info",
    });
  drifts.push(
    ...findDuplicateStructure(expected),
    ...findDuplicateStructure(observed),
  );
  for (const [aspect, a, b] of [
    ["locale", expected.locale, observed.locale],
    ["timeZone", expected.timeZone, observed.timeZone],
  ] as const) {
    if (a === null || b === null) ctx.unknown(null, aspect);
    else if (a !== b) ctx.add({ sheet: null, aspect, code: "value_changed" });
  }
  for (const want of expected.sheets) {
    const have = observed.sheets.find((item) => item.name === want.name);
    if (!have) {
      ctx.add({ sheet: want.name, aspect: "sheet", code: "missing_sheet" });
      continue;
    }
    compareHeaders(ctx, want, have);
    compareGrid(ctx, want, have);
    compareRules(
      ctx,
      want,
      "formulas",
      want.formulas,
      have.formulas,
      (a, b) => a.formula === b.formula,
    );
    compareRules(
      ctx,
      want,
      "validations",
      want.validations,
      have.validations,
      sameValidation,
    );
    compareRules(
      ctx,
      want,
      "formats",
      want.formats,
      have.formats,
      (a, b) => a.type === b.type && a.pattern === b.pattern,
    );
  }
  for (const have of observed.sheets)
    if (!expected.sheets.some((item) => item.name === have.name))
      ctx.add({ sheet: have.name, aspect: "sheet", code: "extra_sheet" });
  const blocking = errors(drifts).length > 0;
  return {
    drifts,
    notVerified,
    independent,
    equivalent: !blocking && notVerified.length === 0 && independent,
    resetReady:
      !blocking &&
      independent &&
      notVerified.every((item) => !item.operational),
  };
}
