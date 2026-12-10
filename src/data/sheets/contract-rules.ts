import type { FinancialSnapshot } from "../../domain/financial-snapshot";
import { entityContracts, type FieldSpec } from "./contract";
import { agreementScopes } from "./vocabulary";

/**
 * Regras compartilhadas pelas validações integral (`validation.ts`, lança) e parcial
 * (`partial-validation.ts`, reporta por aba). Puras: sem I/O, sem dados reais.
 */
type Participant = FinancialSnapshot["participants"][number];
type Expense = FinancialSnapshot["expenses"][number];
type Split = FinancialSnapshot["splits"][number];

/** Alvo da referência de um acordo conforme o escopo; `null` quando o escopo é inválido. */
export function agreementObligationTarget(
  scope: string | null,
): "debts" | "debtGroups" | null {
  if (scope === agreementScopes[0]) return "debts";
  if (scope === agreementScopes[1]) return "debtGroups";
  return null;
}

/** Campos de cada entidade com vocabulário enumerado (vazio é sempre aceito). */
export const vocabularyFields: readonly {
  entity: string;
  spec: FieldSpec;
}[] = entityContracts.flatMap((entity) =>
  entity.fields
    .filter((spec) => spec.vocabulary)
    .map((spec) => ({ entity: entity.key as string, spec })),
);

export function isVocabularyValueValid(
  spec: FieldSpec,
  value: unknown,
): boolean {
  if (!spec.vocabulary) return true;
  return !value || spec.vocabulary.values.includes(value as string);
}

/** Saldo do participante só é verificável com os cinco valores presentes. */
export function participantBalanceMismatch(p: Participant): boolean {
  const values = [
    p.advancedCents,
    p.shareCents,
    p.transferredCents,
    p.receivedCents,
    p.balanceCents,
  ];
  if (!values.every((value) => value !== null)) return false;
  const [advanced, share, transferred, received, balance] = values as number[];
  return advanced - share + transferred - received !== balance;
}

/** Soma dos rateios só é verificável com valor da despesa e todas as partes presentes. */
export function splitTotalMismatch(
  expense: Expense,
  shares: readonly Split[],
): boolean {
  if (
    !shares.length ||
    expense.amountCents === null ||
    !shares.every((split) => split.shareCents !== null)
  )
    return false;
  const total = shares.reduce((sum, split) => sum + (split.shareCents ?? 0), 0);
  return !Number.isSafeInteger(total) || total !== expense.amountCents;
}
