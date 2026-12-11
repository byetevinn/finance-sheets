import type { FinancialSnapshot } from "./financial-snapshot";

export type SheetKey = Exclude<
  keyof FinancialSnapshot,
  "diagnostics" | "availability"
>;
export type ModuleKey =
  | "dashboard"
  | "receivables"
  | "payables"
  | "events"
  | "copy"
  | "agenda"
  | "people";
/** Granularidade do diagnóstico (#165): aba inteira, registro, campo isolado ou relação. */
export type DiagnosticScope = "sheet" | "record" | "field" | "relation";
/** Posição física comprovada (1-based, após resolução/reordenação de cabeçalhos); nunca valores/IDs. */
export interface DiagnosticLocation {
  row: number | null;
  column: number | null;
}
export interface IntegrationDiagnostic {
  sheet: string;
  field: string | null;
  category: string;
  severity: "error" | "warning";
  action: "check_sheet";
  /** Ausente = aba inteira (contrato anterior). */
  scope?: DiagnosticScope;
  /** Chave da aba no snapshot; permite derivar dependências sem texto livre. */
  key?: SheetKey;
  /** Total de ocorrências agrupadas; `locations` guarda no máximo as primeiras. */
  count?: number;
  locations?: DiagnosticLocation[];
}
export interface SnapshotAvailability {
  /** Aba sem nenhum dado utilizável (cabeçalho, grade, leitura): bloqueia módulos que a usam. */
  unavailable: SheetKey[];
  /** Aba lida com registros excluídos por inválidos: listas válidas, agregados indeterminados. */
  incomplete?: SheetKey[];
  /** Registros excluídos por aba (inclui os de identidade desconhecida). */
  excluded?: Partial<Record<SheetKey, number>>;
  /**
   * Registros cujos valores calculados pela planilha (colunas "(auto)") não são confiáveis porque
   * dependem de registro isolado: IDs comprovados, ou "all" quando a associação não é provável
   * (fallback conservador). Esses valores já vêm desconhecidos (null) no snapshot.
   */
  uncertain?: Partial<Record<SheetKey, readonly string[] | "all">>;
  diagnostics: IntegrationDiagnostic[];
}

/**
 * Qualidade (não atualidade) dos dados: confiável, parcial (cobertura incompleta, listas
 * válidas), indeterminado (agregado não calculável com confiança) ou indisponível.
 * "Desatualizado" é eixo temporal da sessão e não aparece aqui.
 */
export type Coverage =
  "available" | "partial" | "indeterminate" | "unavailable";

/**
 * Abas cujas linhas alimentam colunas calculadas de cada aba (conservador; ver
 * docs/data/resiliencia-modulos.md). Uma aba incompleta torna indeterminados os agregados de
 * todas as abas que dela derivam. Coberta por teste contra as referências do contrato.
 */
export const indicatorSources: Record<SheetKey, readonly SheetKey[]> = {
  people: [],
  debts: ["installments", "receipts", "agreements"],
  debtGroups: ["debts", "installments", "receipts", "agreements"],
  installments: ["receipts", "agreements"],
  receipts: [],
  agreements: ["installments"],
  payables: ["payments"],
  payments: [],
  events: ["participants", "expenses", "splits", "settlements"],
  participants: ["expenses", "splits", "settlements"],
  expenses: ["splits"],
  splits: [],
  settlements: ["debts", "payables", "payments", "receipts"],
  history: [],
};

export function affectedSheets(
  a: SnapshotAvailability | undefined,
): SheetKey[] {
  return a ? [...new Set([...a.unavailable, ...(a.incomplete ?? [])])] : [];
}

/** Fecho transitivo das fontes de indicadores, incluindo a própria aba. */
export function indicatorClosure(key: SheetKey): SheetKey[] {
  const seen = new Set<SheetKey>([key]);
  const queue: SheetKey[] = [key];
  while (queue.length)
    for (const next of indicatorSources[queue.shift()!])
      if (!seen.has(next)) {
        seen.add(next);
        queue.push(next);
      }
  return [...seen];
}

/** Agregado sobre as abas indicadas: `unavailable` > `indeterminate` > `available`. */
export function indicatorCoverage(
  snapshot: FinancialSnapshot,
  ...keys: SheetKey[]
): Coverage {
  const a = snapshot.availability;
  if (!a) return "available";
  const closure = keys.flatMap(indicatorClosure);
  if (closure.some((k) => a.unavailable.includes(k))) return "unavailable";
  return closure.some((k) => a.incomplete?.includes(k))
    ? "indeterminate"
    : "available";
}

/** Verdadeiro quando todas as fontes (e suas dependências de cálculo) estão íntegras. */
export function indicatorsKnown(
  snapshot: FinancialSnapshot,
  ...keys: SheetKey[]
): boolean {
  return indicatorCoverage(snapshot, ...keys) === "available";
}

// Dependencies include displayed inputs and source tables of calculated balances.
export const moduleDependencies: Record<ModuleKey, readonly SheetKey[]> = {
  dashboard: [
    "people",
    "debts",
    "debtGroups",
    "agreements",
    "installments",
    "receipts",
    "payables",
    "payments",
    "events",
    "participants",
    "expenses",
    "splits",
    "settlements",
  ],
  receivables: [
    "people",
    "debts",
    "debtGroups",
    "agreements",
    "installments",
    "receipts",
    "history",
  ],
  payables: ["people", "payables", "payments"],
  events: [
    "people",
    "events",
    "participants",
    "expenses",
    "splits",
    "settlements",
  ],
  agenda: [
    "people",
    "debts",
    "installments",
    "receipts",
    "payables",
    "payments",
    "events",
    "participants",
  ],
  /** The Central only needs the person registry; each financial side degrades on its own. */
  people: ["people"],
  copy: [
    "people",
    "debts",
    "debtGroups",
    "installments",
    "agreements",
    "receipts",
  ],
};

export function moduleAvailable(
  snapshot: FinancialSnapshot,
  module: ModuleKey,
): boolean {
  return !snapshot.availability?.unavailable.some((key) =>
    moduleDependencies[module].includes(key),
  );
}
/** Cobertura de lista/superfície: indisponível, parcial (abas incompletas) ou disponível. */
export function moduleCoverage(
  snapshot: FinancialSnapshot,
  module: ModuleKey,
): Coverage {
  if (!moduleAvailable(snapshot, module)) return "unavailable";
  const incomplete = snapshot.availability?.incomplete;
  return incomplete?.some((key) => moduleDependencies[module].includes(key))
    ? "partial"
    : "available";
}
/** Para saídas que não toleram cobertura parcial (cópia/exportação): bloqueia também abas incompletas. */
export function requireComplete(
  snapshot: FinancialSnapshot,
  module: ModuleKey,
): void {
  requireModule(snapshot, module);
  if (moduleCoverage(snapshot, module) !== "available")
    throw new Error("Module data incomplete");
}
export function requireModule(
  snapshot: FinancialSnapshot,
  module: ModuleKey,
): void {
  if (!moduleAvailable(snapshot, module))
    throw new Error("Module data unavailable");
}

export const moduleKeys = Object.keys(moduleDependencies) as ModuleKey[];

/** Telas afetadas por uma aba: listas (dependência direta) e totais (inclui fontes de cálculo). */
export function modulesAffectedBy(key: SheetKey): {
  lists: ModuleKey[];
  totals: ModuleKey[];
} {
  return {
    lists: moduleKeys.filter((m) => moduleDependencies[m].includes(key)),
    totals: moduleKeys.filter((m) =>
      moduleDependencies[m].some((d) => indicatorClosure(d).includes(key)),
    ),
  };
}

/** Valores calculados do registro não são confiáveis (dependem de registro isolado). */
export function isUncertain(
  snapshot: FinancialSnapshot,
  key: SheetKey,
  id: string,
): boolean {
  const u = snapshot.availability?.uncertain?.[key];
  return u === "all" || (!!u && u.includes(id));
}
