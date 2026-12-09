import type { FinancialSnapshot } from "../../domain/financial-snapshot";
import {
  isMonthBasisValid,
  type MonthBasisEntity,
  settlementKinds,
  settlementStatuses,
} from "./vocabulary";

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
    if (name === "diagnostics" || name === "availability") continue;
    const ids = new Set<string>();
    for (const record of records as Ref[]) {
      if (ids.has(record.id)) throw new Error(`Duplicate ID in ${name}`);
      ids.add(record.id);
    }
  }
  for (const debt of s.debts) {
    reference(debt.personId, s.people, "debt person");
    reference(debt.groupId, s.debtGroups, "debt group", false);
    reference(debt.eventSettlementId, s.settlements, "debt settlement", false);
  }
  for (const group of s.debtGroups)
    reference(group.personId, s.people, "group person");
  for (const agreement of s.agreements) {
    if (agreement.scope === "Dívida")
      reference(agreement.obligationId, s.debts, "agreement debt");
    else if (agreement.scope === "Grupo")
      reference(agreement.obligationId, s.debtGroups, "agreement group");
    else throw new Error("Invalid agreement scope");
  }
  for (const item of s.installments) {
    reference(item.debtId, s.debts, "installment debt");
    reference(item.personId, s.people, "installment person");
    reference(item.agreementId, s.agreements, "installment agreement", false);
  }
  for (const item of s.receipts) {
    reference(item.debtId, s.debts, "receipt debt");
    reference(item.installmentId, s.installments, "receipt installment", false);
    reference(item.personId, s.people, "receipt person");
    validateBasis("receipts", item.monthBasis);
    const installment = s.installments.find(
      (entry) => entry.id === item.installmentId,
    );
    if (installment && installment.debtId !== item.debtId)
      throw new Error("Receipt installment debt mismatch");
  }
  for (const item of s.payables) {
    reference(item.creditorId, s.people, "payable creditor");
    reference(item.eventId, s.events, "payable event", false);
    reference(item.settlementId, s.settlements, "payable settlement", false);
  }
  for (const item of s.payments) {
    reference(item.payableId, s.payables, "payment payable");
    reference(item.personId, s.people, "payment person");
    reference(item.settlementId, s.settlements, "payment settlement", false);
    validateBasis("payments", item.monthBasis);
  }
  for (const item of s.events) reference(item.ownerId, s.people, "event owner");
  for (const item of s.participants) {
    reference(item.eventId, s.events, "participant event");
    reference(item.personId, s.people, "participant person");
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
        throw new Error("Participant balance mismatch");
    }
  }
  for (const item of s.expenses) {
    reference(item.eventId, s.events, "expense event");
    reference(item.payerId, s.people, "expense payer");
    reference(item.reversalId, s.expenses, "expense reversal", false);
  }
  for (const item of s.splits) {
    reference(item.eventId, s.events, "split event");
    reference(item.expenseId, s.expenses, "split expense");
    reference(item.personId, s.people, "split person");
    const expense = s.expenses.find((entry) => entry.id === item.expenseId);
    if (expense && expense.eventId !== item.eventId)
      throw new Error("Split event mismatch");
  }
  for (const item of s.settlements) {
    reference(item.eventId, s.events, "settlement event");
    reference(item.debtorId, s.people, "settlement debtor");
    reference(item.creditorId, s.people, "settlement creditor");
    reference(item.parentId, s.settlements, "settlement parent", false);
    if (
      item.kind &&
      !(settlementKinds as readonly string[]).includes(item.kind)
    )
      throw new Error("Invalid settlement kind");
    if (
      item.status &&
      !(settlementStatuses as readonly string[]).includes(item.status)
    )
      throw new Error("Invalid settlement status");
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
        throw new Error("Split total mismatch");
    }
  }
}
function validateBasis(entity: MonthBasisEntity, basis: string | null) {
  if (!isMonthBasisValid(entity, basis)) throw new Error("Invalid month basis");
}

/** Validates documented references retained only in the source rows. */
export function validateRawGroups(
  rows: Record<string, unknown[][]>,
  snapshot: FinancialSnapshot,
) {
  for (const [key, column] of [
    ["installments", 16],
    ["receipts", 9],
  ] as const) {
    for (const row of rows[key] ?? []) {
      if (!row[0]) continue;
      const value = row[column];
      if (value === undefined || value === null || value === "") continue;
      if (typeof value !== "string")
        throw new Error(`Invalid group reference: ${key}`);
      reference(value, snapshot.debtGroups, `${key} group`);
    }
  }
}
