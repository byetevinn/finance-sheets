import { findDuplicateStructure } from "./lab-structure-duplicates";
import type { SheetKey } from "../../domain/availability";
import { entityContracts } from "../sheets/contract";

/**
 * Manifesto estrutural sanitizado do laboratório (#162): 17 abas (14 operacionais + 3 de
 * apresentação), cabeçalhos, fórmulas e validações DOCUMENTADOS, locale e fuso. `null` significa
 * "não fornecido/capturado": nunca é tratado como equivalente. Nada aqui contém dados reais.
 */
export const LAB_LOCALE = "pt_BR";
export const LAB_TIME_ZONE = "America/Sao_Paulo";
export const PRESENTATION_SHEETS = [
  "Dashboard",
  "Dashboard de eventos",
  "Instruções",
] as const;

export type FormulaSpec = { column: string; formula: string };
export type ValidationSpec = { column: string; values: readonly string[] };
export type SheetStructure = {
  name: string;
  key: SheetKey | null;
  operational: boolean;
  /** Cabeçalhos da linha 1; `null` quando não fornecidos (abas de apresentação). */
  headers: readonly string[] | null;
  /** Última coluna do intervalo de dados (A1). */
  end: string | null;
  /** `null` = não capturado; `[]` = capturado e vazio. */
  formulas: readonly FormulaSpec[] | null;
  validations: readonly ValidationSpec[] | null;
};
export type StructureManifest = {
  version: 1;
  locale: string;
  timeZone: string;
  sheets: readonly SheetStructure[];
  /** Cobertura declarada: o que o manifesto documenta de fato. */
  coverage: {
    headers: "documented";
    formulas: "partial";
    validations: "partial";
    formats: "not_provided";
  };
};

export function columnLetter(index: number): string {
  let value = index + 1;
  let letters = "";
  while (value > 0) {
    letters = String.fromCharCode(65 + ((value - 1) % 26)) + letters;
    value = Math.floor((value - 1) / 26);
  }
  return letters;
}

// Única fórmula comprovada no esquema de referência (schema-google-sheets.md, Grupos de dívidas!N).
const documentedFormulas: Partial<Record<string, readonly FormulaSpec[]>> = {
  debtGroups: [
    {
      column: "N",
      formula:
        'INDEX(FILTER(Acordos!A; Acordos!B=grupo; Acordos!E="Ativo"; Acordos!N="Grupo"); 1)',
    },
  ],
};

export function buildStructureManifest(): StructureManifest {
  const operational = entityContracts.map((entity): SheetStructure => {
    const validations = entity.fields
      .filter((spec) => spec.vocabulary)
      .map((spec) => ({
        column: columnLetter(spec.column),
        values: spec.vocabulary!.values,
      }));
    return {
      name: entity.name,
      key: entity.key,
      operational: true,
      headers: entity.headers,
      end: entity.end,
      formulas: documentedFormulas[entity.key] ?? null,
      validations: validations.length ? validations : null,
    };
  });
  const presentation = PRESENTATION_SHEETS.map((name): SheetStructure => ({
    name,
    key: null,
    operational: false,
    headers: null,
    end: null,
    formulas: null,
    validations: null,
  }));
  return {
    version: 1,
    locale: LAB_LOCALE,
    timeZone: LAB_TIME_ZONE,
    sheets: [...operational, ...presentation],
    coverage: {
      headers: "documented",
      formulas: "partial",
      validations: "partial",
      formats: "not_provided",
    },
  };
}

export type Drift = {
  sheet: string | null;
  aspect:
    "sheet" | "headers" | "formulas" | "validations" | "locale" | "timeZone";
  code:
    | "missing_sheet"
    | "extra_sheet"
    | "duplicate_sheet"
    | "header_changed"
    | "header_missing"
    | "header_extra"
    | "formula_changed"
    | "formula_missing"
    | "formula_extra"
    | "formula_duplicate"
    | "validation_changed"
    | "validation_missing"
    | "validation_extra"
    | "validation_duplicate"
    | "value_changed";
  column?: string;
  /** Extras de cabeçalho são compatíveis com o adaptador; demais divergências bloqueiam. */
  severity: "error" | "info";
};
export type DriftReport = {
  drifts: Drift[];
  /** Aspectos esperados que o lado real não forneceu: NÃO verificados, nunca "iguais". */
  notVerified: string[];
};

/** Compara a estrutura esperada com a observada (ex.: exportação sanitizada da sandbox). */
export function compareStructure(
  expected: StructureManifest,
  actual: StructureManifest,
): DriftReport {
  const drifts: Drift[] = [];
  const notVerified: string[] = [];
  notVerified.push(
    "*:formulas",
    "*:validations",
    "*:formats",
    "*:ranges",
    "*:auxiliaryAreas",
  );
  const add = (item: Drift) => drifts.push(item);
  drifts.push(...findDuplicateStructure(expected, actual));
  if (expected.locale !== actual.locale)
    add({
      sheet: null,
      aspect: "locale",
      code: "value_changed",
      severity: "error",
    });
  if (expected.timeZone !== actual.timeZone)
    add({
      sheet: null,
      aspect: "timeZone",
      code: "value_changed",
      severity: "error",
    });
  for (const want of expected.sheets) {
    const have = actual.sheets.find((item) => item.name === want.name);
    if (!have) {
      add({
        sheet: want.name,
        aspect: "sheet",
        code: "missing_sheet",
        severity: "error",
      });
      continue;
    }
    if (!want.headers || !have.headers)
      notVerified.push(`${want.name}:headers`);
    if (!want.formulas || !have.formulas)
      notVerified.push(`${want.name}:formulas`);
    if (!want.validations || !have.validations)
      notVerified.push(`${want.name}:validations`);
    if (want.headers) {
      if (!have.headers) notVerified.push(`${want.name}:headers`);
      else
        want.headers.forEach((header, index) => {
          const column = columnLetter(index);
          const found = have.headers![index];
          if (found === undefined)
            add({
              sheet: want.name,
              aspect: "headers",
              code: "header_missing",
              column,
              severity: "error",
            });
          else if (found !== header)
            add({
              sheet: want.name,
              aspect: "headers",
              code: "header_changed",
              column,
              severity: "error",
            });
        });
      if (have.headers && have.headers.length > want.headers.length)
        add({
          sheet: want.name,
          aspect: "headers",
          code: "header_extra",
          column: columnLetter(want.headers.length),
          severity: "info",
        });
    }
    for (const formula of want.formulas ?? []) {
      if (!have.formulas) notVerified.push(`${want.name}:formulas`);
      else {
        const found = have.formulas.find(
          (item) => item.column === formula.column,
        );
        if (!found)
          add({
            sheet: want.name,
            aspect: "formulas",
            code: "formula_missing",
            column: formula.column,
            severity: "error",
          });
        else if (found.formula !== formula.formula)
          add({
            sheet: want.name,
            aspect: "formulas",
            code: "formula_changed",
            column: formula.column,
            severity: "error",
          });
      }
    }
    if (want.formulas && have.formulas)
      for (const formula of have.formulas)
        if (!want.formulas.some((item) => item.column === formula.column))
          add({
            sheet: want.name,
            aspect: "formulas",
            code: "formula_extra",
            column: formula.column,
            severity: "error",
          });
    for (const rule of want.validations ?? []) {
      if (!have.validations) notVerified.push(`${want.name}:validations`);
      else {
        const found = have.validations.find(
          (item) => item.column === rule.column,
        );
        if (!found)
          add({
            sheet: want.name,
            aspect: "validations",
            code: "validation_missing",
            column: rule.column,
            severity: "error",
          });
        else if (found.values.join("\u0000") !== rule.values.join("\u0000"))
          add({
            sheet: want.name,
            aspect: "validations",
            code: "validation_changed",
            column: rule.column,
            severity: "error",
          });
      }
    }
    if (want.validations && have.validations)
      for (const rule of have.validations)
        if (!want.validations.some((item) => item.column === rule.column))
          add({
            sheet: want.name,
            aspect: "validations",
            code: "validation_extra",
            column: rule.column,
            severity: "error",
          });
  }
  for (const have of actual.sheets)
    if (!expected.sheets.some((item) => item.name === have.name))
      add({
        sheet: have.name,
        aspect: "sheet",
        code: "extra_sheet",
        severity: "error",
      });
  return { drifts, notVerified: [...new Set(notVerified)] };
}
