import type { FinancialSnapshot } from "../../domain/financial-snapshot";
import type { SheetKey } from "../../domain/availability";
import { referenceLinks } from "./contract";
import {
  agreementObligationTarget,
  isVocabularyValueValid,
  participantBalanceMismatch,
  splitTotalMismatch,
  vocabularyFields,
} from "./contract-rules";

type Entry = { id: string };
type Reporter = (key: SheetKey, field: string, category: string) => void;

export function validatePartialSnapshot(
  s: FinancialSnapshot,
  rows: Record<string, unknown[][]>,
  unavailable: SheetKey[],
  report: Reporter,
): void {
  const blocked = (key: SheetKey) => unavailable.includes(key);
  const entries = (key: SheetKey) => s[key] as Entry[];
  const fail = (key: SheetKey, field: string, category: string) => {
    if (!blocked(key)) report(key, field, category);
  };
  const check = (
    from: SheetKey,
    field: string,
    to: SheetKey,
    values: unknown[],
    required = false,
  ) => {
    if (blocked(from)) return;
    for (const value of values) {
      if (value == null || value === "") {
        if (required) fail(from, field, "invalid_reference");
      } else if (blocked(to)) {
        fail(from, field, "dependency_unavailable");
      } else if (
        typeof value !== "string" ||
        !entries(to).some((entry) => entry.id === value)
      ) {
        fail(from, field, "invalid_reference");
      }
      if (blocked(from)) break;
    }
  };
  const vocabulary = (entities: readonly SheetKey[]) => {
    for (const { entity, spec } of vocabularyFields) {
      const key = entity as SheetKey;
      if (!entities.includes(key) || blocked(key)) continue;
      const values = s[key] as unknown as Record<string, unknown>[];
      if (
        values.some(
          (item) => !isVocabularyValueValid(spec, item[spec.property]),
        )
      )
        fail(key, spec.property, "invalid_value");
    }
  };
  // Iterate to propagate a failed destination through references actually present in source rows.
  let previous = -1;
  while (previous !== unavailable.length) {
    previous = unavailable.length;
    for (const link of referenceLinks) {
      check(
        link.from,
        link.field,
        link.to,
        link.raw
          ? (rows[link.from] ?? [])
              .filter((row) => row[0])
              .map((row) => row[link.column])
          : entries(link.from).map(
              (x) => (x as unknown as Record<string, unknown>)[link.field],
            ),
        link.required,
      );
    }
    for (const item of s.agreements) {
      if (blocked("agreements")) break;
      const target = agreementObligationTarget(item.scope);
      if (!target) fail("agreements", "scope", "invalid_value");
      else
        check("agreements", "obligationId", target, [item.obligationId], true);
    }
    // Mantém a ordem de diagnósticos: vocabulários de mês, saldo de participantes, acertos.
    vocabulary(["receipts", "payments"]);
    if (!blocked("participants"))
      for (const p of s.participants)
        if (participantBalanceMismatch(p))
          fail("participants", "balanceCents", "balance_mismatch");
    vocabulary(["settlements"]);
    if (!blocked("receipts") && !blocked("installments"))
      for (const item of s.receipts) {
        const installment = s.installments.find(
          (entry) => entry.id === item.installmentId,
        );
        if (installment && installment.debtId !== item.debtId)
          fail("receipts", "installmentId", "relationship_mismatch");
      }
    if (!blocked("splits") && !blocked("expenses")) {
      for (const item of s.splits) {
        const expense = s.expenses.find((entry) => entry.id === item.expenseId);
        if (expense && expense.eventId !== item.eventId)
          fail("splits", "eventId", "relationship_mismatch");
      }
      if (!blocked("splits"))
        for (const expense of s.expenses) {
          const shares = s.splits.filter(
            (split) => split.expenseId === expense.id,
          );
          if (splitTotalMismatch(expense, shares)) {
            fail("splits", "shareCents", "total_mismatch");
            fail("expenses", "amountCents", "total_mismatch");
          }
        }
    }
  }
}
