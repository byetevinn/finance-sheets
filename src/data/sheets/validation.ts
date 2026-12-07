import type { FinancialSnapshot } from "../../domain/financial-snapshot";

type Ref = { id: string };
function reference(
  value: string | null,
  records: readonly Ref[],
  label: string,
  required = true,
) {
  if (value === null && !required) return;
  if (!value || !records.some((item) => item.id === value))
    throw new Error(`Invalid reference: ${label}`);
}

export function validateSnapshot(s: FinancialSnapshot) {
  for (const [name, records] of Object.entries(s)) {
    const ids = new Set<string>();
    for (const record of records as Ref[]) {
      if (ids.has(record.id))
        throw new Error(`Duplicate ID in ${name}: ${record.id}`);
      ids.add(record.id);
    }
  }
  for (const debt of s.debts) {
    reference(debt.personId, s.people, `debt ${debt.id} person`);
    reference(debt.groupId, s.debtGroups, `debt ${debt.id} group`, false);
    reference(
      debt.eventSettlementId,
      s.settlements,
      `debt ${debt.id} settlement`,
      false,
    );
  }
  for (const group of s.debtGroups)
    reference(group.personId, s.people, `group ${group.id} person`);
  for (const agreement of s.agreements) {
    if (agreement.scope === "Dívida")
      reference(
        agreement.obligationId,
        s.debts,
        `agreement ${agreement.id} debt`,
      );
    else if (agreement.scope === "Grupo")
      reference(
        agreement.obligationId,
        s.debtGroups,
        `agreement ${agreement.id} group`,
      );
    else throw new Error(`Invalid agreement scope: ${agreement.id}`);
  }
  for (const item of s.installments) {
    reference(item.debtId, s.debts, `installment ${item.id} debt`);
    reference(item.personId, s.people, `installment ${item.id} person`);
    reference(
      item.agreementId,
      s.agreements,
      `installment ${item.id} agreement`,
      false,
    );
  }
  for (const item of s.receipts) {
    reference(item.debtId, s.debts, `receipt ${item.id} debt`);
    reference(
      item.installmentId,
      s.installments,
      `receipt ${item.id} installment`,
      false,
    );
    reference(item.personId, s.people, `receipt ${item.id} person`);
    validateBasis(item.monthBasis, item.id);
    const installment = s.installments.find(
      (entry) => entry.id === item.installmentId,
    );
    if (installment && installment.debtId !== item.debtId)
      throw new Error(`Receipt installment debt mismatch: ${item.id}`);
  }
  for (const item of s.payables) {
    reference(item.creditorId, s.people, `payable ${item.id} creditor`);
    reference(item.eventId, s.events, `payable ${item.id} event`, false);
    reference(
      item.settlementId,
      s.settlements,
      `payable ${item.id} settlement`,
      false,
    );
  }
  for (const item of s.payments) {
    reference(item.payableId, s.payables, `payment ${item.id} payable`);
    reference(item.personId, s.people, `payment ${item.id} person`);
    reference(
      item.settlementId,
      s.settlements,
      `payment ${item.id} settlement`,
      false,
    );
    validateBasis(item.monthBasis, item.id);
  }
  for (const item of s.events)
    reference(item.ownerId, s.people, `event ${item.id} owner`);
  for (const item of s.participants) {
    reference(item.eventId, s.events, `participant ${item.id} event`);
    reference(item.personId, s.people, `participant ${item.id} person`);
  }
  for (const participant of s.participants) {
    const values = [
      participant.advancedCents,
      participant.shareCents,
      participant.transferredCents,
      participant.receivedCents,
      participant.balanceCents,
    ];
    if (values.every((value) => value !== null)) {
      const [advanced, share, transferred, received, balance] =
        values as number[];
      if (advanced - share + transferred - received !== balance)
        throw new Error(`Participant balance mismatch: ${participant.id}`);
    }
  }
  for (const item of s.expenses) {
    reference(item.eventId, s.events, `expense ${item.id} event`);
    reference(item.payerId, s.people, `expense ${item.id} payer`);
    reference(
      item.reversalId,
      s.expenses,
      `expense ${item.id} reversal`,
      false,
    );
  }
  for (const item of s.splits) {
    reference(item.eventId, s.events, `split ${item.id} event`);
    reference(item.expenseId, s.expenses, `split ${item.id} expense`);
    reference(item.personId, s.people, `split ${item.id} person`);
    const expense = s.expenses.find((entry) => entry.id === item.expenseId);
    if (expense && expense.eventId !== item.eventId)
      throw new Error(`Split event mismatch: ${item.id}`);
  }
  for (const item of s.settlements) {
    if (item.obligationId !== null)
      throw new Error(
        `Unresolved polymorphic settlement reference: ${item.id}`,
      );
    reference(item.eventId, s.events, `settlement ${item.id} event`);
    reference(item.debtorId, s.people, `settlement ${item.id} debtor`);
    reference(item.creditorId, s.people, `settlement ${item.id} creditor`);
    reference(
      item.parentId,
      s.settlements,
      `settlement ${item.id} parent`,
      false,
    );
    if (item.kind && !["Definido", "Transferência"].includes(item.kind))
      throw new Error(`Invalid settlement kind: ${item.id}`);
    if (item.status && !["Ativo", "Cancelado"].includes(item.status))
      throw new Error(`Invalid settlement status: ${item.id}`);
  }
  for (const item of s.history) {
    if (item.relatedId !== null)
      throw new Error(`Unresolved polymorphic history reference: ${item.id}`);
    reference(item.debtId, s.debts, `history ${item.id} debt`, false);
  }
  for (const expense of s.expenses) {
    const shares = s.splits.filter((split) => split.expenseId === expense.id);
    if (
      shares.length &&
      expense.amountCents !== null &&
      shares.every((split) => split.shareCents !== null)
    ) {
      const total = shares.reduce(
        (sum, split) => sum + (split.shareCents ?? 0),
        0,
      );
      if (!Number.isSafeInteger(total) || total !== expense.amountCents)
        throw new Error(`Split total mismatch: ${expense.id}`);
    }
  }
}
function validateBasis(basis: string | null, id: string) {
  if (
    basis &&
    !["Data real", "Competência da parcela", "Sem referência"].includes(basis)
  )
    throw new Error(`Invalid month basis: ${id}`);
}

/** Validates documented references retained only in the source rows. */
export function validateRawGroups(
  rows: Record<string, unknown[][]>,
  snapshot: FinancialSnapshot,
) {
  for (const row of rows.debtGroups ?? []) {
    if (row[0] && row[13] !== undefined && row[13] !== null && row[13] !== "")
      throw new Error(
        `Unresolved active agreement representation: ${String(row[0])}`,
      );
  }
  for (const [key, column] of [
    ["installments", 16],
    ["receipts", 9],
    ["history", 15],
  ] as const) {
    for (const row of rows[key] ?? []) {
      if (!row[0]) continue;
      const value = row[column];
      if (value === undefined || value === null || value === "") continue;
      if (typeof value !== "string")
        throw new Error(`Invalid group reference: ${key}`);
      reference(value, snapshot.debtGroups, `${key} ${String(row[0])} group`);
    }
  }
}
