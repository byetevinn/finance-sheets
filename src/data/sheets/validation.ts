import type { FinancialSnapshot } from "../../domain/financial-snapshot";
import type { SheetKey } from "../../domain/availability";
import { referenceLinks, type ReferenceLink } from "./contract";
import {
  agreementObligationTarget,
  isVocabularyValueValid,
  participantBalanceMismatch,
  splitTotalMismatch,
  vocabularyFields,
} from "./contract-rules";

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
const label = (link: ReferenceLink) =>
  `${link.from} ${link.field.replace(/Id$/, "")}`;
const records = (s: FinancialSnapshot, key: SheetKey) =>
  s[key] as unknown as Record<string, string | null>[] & Ref[];

export function validateSnapshot(s: FinancialSnapshot) {
  for (const [name, entries] of Object.entries(s)) {
    if (name === "diagnostics" || name === "availability") continue;
    const ids = new Set<string>();
    for (const record of entries as Ref[]) {
      if (ids.has(record.id)) throw new Error(`Duplicate ID in ${name}`);
      ids.add(record.id);
    }
  }
  // Referências e vocabulários vêm do contrato por entidade (mesma fonte do caminho parcial).
  for (const link of referenceLinks.filter((item) => !item.raw))
    for (const item of records(s, link.from))
      reference(
        item[link.field],
        records(s, link.to),
        label(link),
        link.required,
      );
  for (const { entity, spec } of vocabularyFields)
    for (const item of records(s, entity as SheetKey))
      if (!isVocabularyValueValid(spec, item[spec.property]))
        throw new Error(`Invalid ${spec.vocabulary?.label}`);
  for (const agreement of s.agreements) {
    const target = agreementObligationTarget(agreement.scope);
    if (!target) throw new Error("Invalid agreement scope");
    reference(
      agreement.obligationId,
      s[target],
      target === "debts" ? "agreement debt" : "agreement group",
    );
  }
  for (const item of s.receipts) {
    const installment = s.installments.find(
      (entry) => entry.id === item.installmentId,
    );
    if (installment && installment.debtId !== item.debtId)
      throw new Error("Receipt installment debt mismatch");
  }
  for (const participant of s.participants)
    if (participantBalanceMismatch(participant))
      throw new Error("Participant balance mismatch");
  for (const item of s.splits) {
    const expense = s.expenses.find((entry) => entry.id === item.expenseId);
    if (expense && expense.eventId !== item.eventId)
      throw new Error("Split event mismatch");
  }
  for (const expense of s.expenses)
    if (
      splitTotalMismatch(
        expense,
        s.splits.filter((split) => split.expenseId === expense.id),
      )
    )
      throw new Error("Split total mismatch");
}

/** Valida referências documentadas retidas apenas nas linhas de origem (campos `raw`). */
export function validateRawGroups(
  rows: Record<string, unknown[][]>,
  snapshot: FinancialSnapshot,
) {
  for (const link of referenceLinks.filter((item) => item.raw)) {
    for (const row of rows[link.from] ?? []) {
      if (!row[0]) continue;
      const value = row[link.column];
      if (value === undefined || value === null || value === "") continue;
      if (typeof value !== "string")
        throw new Error(`Invalid group reference: ${link.from}`);
      reference(value, records(snapshot, link.to), label(link));
    }
  }
}
