import {
  pad,
  type LabDebt,
  type LabEvent,
  type LabExpense,
  type LabPayable,
  type LabReceipt,
} from "./lab-model";

/** Ferramentas de construção de cenários (#163): helpers determinísticos e sem regra financeira do app. */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Divide `cents` entre `n` partes iguais que somam exatamente o total, pela regra OBSERVADA na
 * fórmula `Rateios!G` (peso igual): parte i = ROUND(total·i/n) − ROUND(total·(i−1)/n), com
 * arredondamento do ponto médio para longe do zero (como o ROUND do Google). Em aritmética
 * inteira; o resto cai onde o arredondamento acumulado o põe, igual ao da planilha.
 */
export function allocate(cents: number, n: number): number[] {
  const sign = cents < 0 ? -1 : 1;
  const abs = Math.abs(cents);
  const cumulative = (i: number) => Math.floor((2 * abs * i + n) / (2 * n));
  return Array.from(
    { length: n },
    (_, i) => sign * (cumulative(i + 1) - cumulative(i)) + 0,
  );
}

export type Rand = { int: (min: number, max: number) => number };
export const people = (count: number, unnamed = -1) =>
  Array.from({ length: count }, (_, i) => ({
    id: `PES-${pad(i + 1)}`,
    name: i === unnamed ? null : `Pessoa fictícia ${i + 1}`,
  }));

export function debt(
  n: number,
  personId: string,
  original: number,
  due: number | null,
  receipts: Omit<LabReceipt, "id" | "installmentId">[],
  linked = true,
): LabDebt {
  const installment = {
    id: `PAR-${pad(n)}-1`,
    version: 1,
    number: 1,
    dueDate: due,
    expectedCents: original,
    historicalCents: original,
    active: true,
  };
  return {
    id: `DIV-${pad(n)}`,
    personId,
    originalCents: original,
    adjustmentCents: 0,
    installments: [installment],
    receipts: receipts.map((r, i) => ({
      ...r,
      id: `REC-${pad(n)}-${i + 1}`,
      installmentId: linked ? installment.id : null,
    })),
    groupId: null,
  };
}
export function expense(
  id: string,
  event: { participantIds: string[] },
  payerIndex: number,
  cents: number,
  extra: Partial<LabExpense> = {},
): LabExpense {
  return {
    id,
    payerId: event.participantIds[payerIndex],
    cents,
    currency: "BRL",
    originalAmount: cents / 100,
    exchangeRate: 1,
    kind: "Despesa",
    reversesId: null,
    shares: allocate(cents, event.participantIds.length),
    ...extra,
  };
}
export function event(
  n: number,
  ids: string[],
  build: (e: LabEvent) => LabExpense[],
): LabEvent {
  const e: LabEvent = {
    id: `EVE-${pad(n)}`,
    ownerId: ids[0],
    participantIds: ids,
    expenses: [],
  };
  e.expenses = build(e);
  return e;
}
export const payable = (
  n: number,
  creditorId: string,
  original: number,
  dueDate: number | null,
  payments: { cents: number; date: number | null }[],
): LabPayable => ({
  id: `CTA-${pad(n)}`,
  creditorId,
  originalCents: original,
  adjustmentCents: 0,
  dueDate,
  payments: payments.map((p, i) => ({ ...p, id: `PAG-${pad(n)}-${i + 1}` })),
  eventId: null,
  settlementId: null,
});
