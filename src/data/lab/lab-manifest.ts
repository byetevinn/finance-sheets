import type { SheetKey } from "../../domain/availability";
import { entityContracts } from "../sheets/contract";

/**
 * Manifesto estrutural sanitizado do laboratório (#162): 17 abas (14 operacionais + 3 de
 * apresentação), cabeçalhos, fórmulas, validações, formatos, intervalos e áreas auxiliares.
 * `null` significa "não fornecido/capturado" e NUNCA é tratado como equivalente a vazio (`[]`).
 * Nada aqui contém dados reais. Fonte: contrato (#161) e esquema documentado; o que não está
 * documentado permanece `null` até uma captura sanitizada comprovada (lab-capture.ts).
 */
export const LAB_LOCALE = "pt_BR";
export const LAB_TIME_ZONE = "America/Sao_Paulo";
export const PRESENTATION_SHEETS = [
  "Dashboard",
  "Dashboard de eventos",
  "Instruções",
] as const;

/** Linhas afetadas por uma regra, ex.: `2:1500`; `null` = intervalo não fornecido. */
export type RuleRange = string | null;
export type FormulaSpec = {
  column: string;
  formula: string;
  range?: RuleRange;
};
/**
 * Regra de validação de dados: condição (`ONE_OF_LIST`, `NUMBER_GREATER`, ...), operandos na ordem
 * (itens da lista ou valores/referências/fórmulas da condição; datas relativas como `relative:TODAY`)
 * e opções. `strict`/`showCustomUi` `undefined` = não especificado (esperado) ou desconhecido
 * (observado): nunca equivalente a `false`.
 */
export type ValidationSpec = {
  column: string;
  condition: string;
  values: readonly string[];
  strict?: boolean;
  showCustomUi?: boolean;
  range?: RuleRange;
};
export type FormatSpec = {
  column: string;
  type: string;
  pattern: string | null;
  range?: RuleRange;
};
export type AuxiliaryArea = { range: string; headers: readonly string[] };
export type GridSize = { rows: number; columns: number };

export type SheetStructure = {
  name: string;
  key: SheetKey | null;
  operational: boolean;
  /** Cabeçalhos da linha 1 (inclui áreas auxiliares contíguas); `null` quando não fornecidos. */
  headers: readonly string[] | null;
  /** Última coluna do intervalo de dados do contrato (A1). */
  end: string | null;
  /** Dimensão da grade (observada) ou mínima exigida (esperada). */
  grid: GridSize | null;
  formulas: readonly FormulaSpec[] | null;
  validations: readonly ValidationSpec[] | null;
  formats: readonly FormatSpec[] | null;
  /** Colunas auxiliares fora do contrato (ex.: Grupos Q:X); `[]` = capturado e inexistente. */
  auxiliary: readonly AuxiliaryArea[] | null;
};
export type Provenance =
  | { kind: "documented" }
  | {
      kind: "capture";
      label: string;
      /** `declared`: grade declarada completa pelo operador (sem metadados de linha/coluna). */
      coverage?: "declared";
    };
export type StructureManifest = {
  version: 2;
  provenance: Provenance;
  locale: string | null;
  timeZone: string | null;
  sheets: readonly SheetStructure[];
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
export function columnIndex(letters: string): number {
  let value = 0;
  for (const char of letters) value = value * 26 + (char.charCodeAt(0) - 64);
  return value - 1;
}

/** Coluna automática = cabeçalho com sufixo "(auto)" (esquema: nunca escrever nelas). */
export const isAutoHeader = (header: string): boolean =>
  /\(auto\)\s*$/i.test(header);
export function autoColumns(headers: readonly string[]): string[] {
  return headers.flatMap((header, index) =>
    isAutoHeader(header) ? [columnLetter(index)] : [],
  );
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
// Áreas auxiliares documentadas (schema-google-sheets.md): só Grupos de dívidas Q:X.
const documentedAuxiliary: Partial<Record<string, readonly AuxiliaryArea[]>> = {
  debtGroups: [
    {
      range: "Q1:X1",
      headers: [
        "ID pessoa",
        "Pessoa",
        "Grupo / dívida",
        "Saldo",
        "Situação",
        "Atenção (valor)",
        "Composição",
        "ID unidade",
      ],
    },
  ],
};

export function buildStructureManifest(): StructureManifest {
  const operational = entityContracts.map((entity): SheetStructure => {
    const validations = entity.fields
      .filter((spec) => spec.vocabulary)
      .map((spec) => ({
        column: columnLetter(spec.column),
        condition: "ONE_OF_LIST",
        values: spec.vocabulary!.values,
      }));
    return {
      name: entity.name,
      key: entity.key,
      operational: true,
      headers: entity.headers,
      end: entity.end,
      grid: null,
      formulas: documentedFormulas[entity.key] ?? null,
      validations: validations.length ? validations : null,
      formats: null,
      auxiliary: documentedAuxiliary[entity.key] ?? null,
    };
  });
  const presentation = PRESENTATION_SHEETS.map((name): SheetStructure => ({
    name,
    key: null,
    operational: false,
    headers: null,
    end: null,
    grid: null,
    formulas: null,
    validations: null,
    formats: null,
    auxiliary: null,
  }));
  return {
    version: 2,
    provenance: { kind: "documented" },
    locale: LAB_LOCALE,
    timeZone: LAB_TIME_ZONE,
    sheets: [...operational, ...presentation],
  };
}

export type CoverageLevel = "complete" | "partial" | "none";
export type Coverage = Record<
  | "headers"
  | "formulas"
  | "validations"
  | "formats"
  | "ranges"
  | "auxiliary"
  | "environment",
  CoverageLevel
>;
function level(known: number, total: number): CoverageLevel {
  return known === 0 ? "none" : known === total ? "complete" : "partial";
}
/**
 * Cobertura REAL, calculada do conteúdo (nunca declarada à mão). Só as 14 abas operacionais
 * contam: são as que o reset toca. "complete" exige tudo conhecido, inclusive uma fórmula
 * para cada coluna automática; apresentação não é tocada e fica registrada à parte na comparação.
 */
export function coverageOf(manifest: StructureManifest): Coverage {
  const ops = manifest.sheets.filter((sheet) => sheet.operational);
  const count = (known: (sheet: SheetStructure) => boolean) =>
    level(ops.filter(known).length, ops.length);
  const formulasKnown = (sheet: SheetStructure) =>
    sheet.formulas !== null &&
    sheet.headers !== null &&
    autoColumns(sheet.headers).every((column) =>
      sheet.formulas!.some((formula) => formula.column === column),
    );
  const specs = (sheet: SheetStructure) => [
    ...(sheet.formulas ?? []),
    ...(sheet.validations ?? []),
    ...(sheet.formats ?? []),
  ];
  const rangesKnown = (sheet: SheetStructure) =>
    sheet.grid !== null && specs(sheet).every((spec) => !!spec.range);
  const environment = [manifest.locale, manifest.timeZone].filter(Boolean);
  return {
    headers: count((sheet) => sheet.headers !== null),
    formulas: count(formulasKnown),
    validations: count((sheet) => sheet.validations !== null),
    formats: count((sheet) => sheet.formats !== null),
    ranges: count(rangesKnown),
    auxiliary: count((sheet) => sheet.auxiliary !== null),
    environment: level(environment.length, 2),
  };
}
export const isCompleteCoverage = (coverage: Coverage): boolean =>
  Object.values(coverage).every((item) => item === "complete");
