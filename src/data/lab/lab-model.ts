import { contractFor } from "../sheets/contract";
import type { SheetKey } from "../../domain/availability";

/**
 * Modelo-fonte dos cenários do laboratório (#163): valores em CENTAVOS inteiros. O oráculo
 * (`lab-oracle.ts`) calcula totais deste modelo, nunca das linhas renderizadas nem do app.
 */
export type LabReceipt = {
  id: string;
  cents: number;
  date: number | null;
  month: string;
};
export type LabDebt = {
  id: string;
  personId: string;
  originalCents: number;
  receipts: LabReceipt[];
  groupId: string | null;
};
export type LabPayable = {
  id: string;
  creditorId: string;
  originalCents: number;
  payments: { id: string; cents: number; date: number }[];
};
export type LabExpense = { id: string; payerId: string; cents: number };
export type LabEvent = {
  id: string;
  ownerId: string;
  participantIds: string[];
  expenses: LabExpense[];
};
export type LabModel = {
  people: { id: string; name: string | null }[];
  debts: LabDebt[];
  payables: LabPayable[];
  events: LabEvent[];
  /** Grupo com acordo ativo (cenário completo). */
  group: { id: string; personId: string; agreementId: string } | null;
  settlement: {
    id: string;
    eventId: string;
    debtorId: string;
    creditorId: string;
    cents: number;
  } | null;
};

/** Rateio igual em centavos: o resto vai, 1 centavo por vez, aos primeiros participantes. */
export function equalSplit(cents: number, people: readonly string[]): number[] {
  const base = Math.floor(cents / people.length);
  const rest = cents - base * people.length;
  return people.map((_, index) => base + (index < rest ? 1 : 0));
}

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
export const BASE_DATE = 46023; // 2026-01-01 (serial do Sheets)
export const monthOf = (serial: number) =>
  new Date(Date.UTC(1899, 11, 30) + serial * 86400000)
    .toISOString()
    .slice(0, 7);
export const pad = (n: number): string => String(n).padStart(3, "0");
