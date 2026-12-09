import { contractFor } from "../sheets/contract";
import type { SheetKey } from "../../domain/availability";

/**
 * Modelo-fonte dos cenários do laboratório (#163): valores em CENTAVOS inteiros, datas em serial
 * do Sheets (`null` = data desconhecida, nunca zero). É a verdade esperada: o renderizador
 * (`lab-render*.ts`) a projeta nas abas (simulando o recálculo do Google) e o oráculo
 * (`lab-oracle.ts`) deriva os resultados esperados do app SOMENTE daqui, com código próprio.
 * Rateios e conversões são VALORES EXPLÍCITOS do cenário (não regra do app): ver validateModel.
 */
export type LabInstallment = {
  id: string;
  version: number;
  number: number;
  /** `null` = vencimento desconhecido (sem prazo). */
  dueDate: number | null;
  expectedCents: number;
  /** Previsão histórica (base do "previsto mensal"). */
  historicalCents: number;
  active: boolean;
};
export type LabReceipt = {
  id: string;
  /** `null` = recebimento sem parcela vinculada. */
  installmentId: string | null;
  cents: number;
  /** `null` = sem data real; a competência vem do vencimento da parcela vinculada, se houver. */
  date: number | null;
};
export type LabDebt = {
  id: string;
  personId: string;
  originalCents: number;
  /** Ajuste líquido de principal (histórico de renegociação). */
  adjustmentCents: number;
  installments: LabInstallment[];
  receipts: LabReceipt[];
  groupId: string | null;
  /** Saldo desconhecido (célula vazia): o total do app deve ser `null`, não zero. */
  balanceUnknown?: boolean;
};
export type LabPayment = {
  id: string;
  cents: number;
  date: number | null;
};
export type LabPayable = {
  id: string;
  creditorId: string;
  originalCents: number;
  adjustmentCents: number;
  dueDate: number | null;
  payments: LabPayment[];
  eventId: string | null;
  settlementId: string | null;
};
export type LabExpense = {
  id: string;
  payerId: string;
  /** Em centavos BRL; negativo no estorno. */
  cents: number;
  currency: string;
  /** Valor na moeda original e câmbio: o produto (em centavos) é exato, sem arredondar. */
  originalAmount: number;
  exchangeRate: number;
  /** `Estorno` aponta a despesa original em `reversesId`. */
  kind: "Despesa" | "Estorno";
  reversesId: string | null;
  /** Partes EXPLÍCITAS por participante, na ordem de `participantIds`; somam `cents`. */
  shares: number[];
};
export type LabEvent = {
  id: string;
  ownerId: string;
  participantIds: string[];
  expenses: LabExpense[];
};
export type LabSettlement = {
  id: string;
  eventId: string;
  debtorId: string;
  creditorId: string;
  cents: number;
  kind: "Definido" | "Transferência";
  parentId: string | null;
  status: "Ativo" | "Cancelado";
};
export type LabAgreement = {
  id: string;
  obligationId: string;
  scope: "Dívida" | "Grupo";
  version: number;
  active: boolean;
};
export type LabHistory = {
  id: string;
  debtId: string;
  kind: string;
  groupId: string | null;
  principalAdjustmentCents: number;
};
export type LabModel = {
  people: { id: string; name: string | null }[];
  debts: LabDebt[];
  groups: { id: string; personId: string; agreementId: string | null }[];
  agreements: LabAgreement[];
  history: LabHistory[];
  payables: LabPayable[];
  events: LabEvent[];
  settlements: LabSettlement[];
};
export const emptyModel = (): LabModel => ({
  people: [],
  debts: [],
  groups: [],
  agreements: [],
  history: [],
  payables: [],
  events: [],
  settlements: [],
});

export const reais = (cents: number): number =>
  Number((cents / 100).toFixed(2));

/** Monta uma linha no layout canônico a partir do contrato (colunas não informadas ficam vazias). */
export function buildRow(
  key: SheetKey,
  values: Record<string, unknown>,
): unknown[] {
  const contract = contractFor(key);
  const row: unknown[] = contract.headers.map(() => "");
  for (const [property, value] of Object.entries(values)) {
    const spec = contract.fields.find((item) => item.property === property);
    if (!spec) throw new Error(`Unknown lab field: ${key}.${property}`);
    row[spec.column] = value;
  }
  return row;
}

export type LabTables = Record<string, unknown[][]>;
export const serialOf = (iso: string): number =>
  Math.round(
    (Date.parse(`${iso}T00:00:00Z`) - Date.UTC(1899, 11, 30)) / 86400000,
  );
export const isoOf = (serial: number): string =>
  new Date(Date.UTC(1899, 11, 30) + serial * 86400000)
    .toISOString()
    .slice(0, 10);
export const monthOf = (serial: number): string => isoOf(serial).slice(0, 7);
/**
 * Datas sempre longe de "hoje" para o resultado não depender do dia da execução (TODAY() do
 * Google): passado = 2025, futuro = 2099. Nenhum cenário gera datas próximas do presente.
 */
export const PAST = serialOf("2025-03-01");
export const FUTURE = serialOf("2099-01-01");
export const pad = (n: number): string => String(n).padStart(3, "0");
