import type { SheetKey } from "../../domain/availability";
import { referenceLinks } from "./contract";
import {
  agreementObligationTarget,
  isVocabularyValueValid,
  participantBalanceMismatch,
  splitTotalMismatch,
  vocabularyFields,
} from "./contract-rules";
import type { TableRead } from "./read-table";

type Rec = Record<string, string | number | null>;

/** Tabela lida com seus registros ainda válidos; a validação só marca exclusões (nunca escolhe vencedor). */
export type ValidationTable = {
  key: SheetKey;
  records: Rec[];
  recordRows: unknown[][];
  alive: boolean[];
  ids: Set<string>;
  index: Map<string, number>;
  /** IDs excluídos (lidos ou em cascata) e quantidade de exclusões com identidade ilegível. */
  deadIds: Set<string>;
  unknownDead: number;
};

export type Report = (
  key: SheetKey,
  index: number,
  field: string,
  category: string,
) => void;

export function validationTable(
  key: SheetKey,
  read: TableRead,
): ValidationTable {
  const index = new Map(read.records.map((r, i) => [r.id as string, i]));
  return {
    key,
    records: read.records,
    recordRows: read.recordRows,
    alive: read.records.map(() => true),
    ids: new Set(index.keys()),
    index,
    deadIds: new Set(read.excludedIds),
    unknownDead: read.unknownExcluded,
  };
}

const isEmpty = (value: unknown) => value == null || value === "";

/**
 * Validação por registro (#165), mesmas regras do contrato usadas pela validação integral:
 * referências, vocabulários, saldo de participantes, coerência recibo/parcela e rateios.
 * Cada defeito exclui só o registro afetado; a exclusão propaga em cascata (ponto fixo) aos
 * registros que dependem dele. Referência a destino com exclusões de identidade ilegível é
 * `dependency_unavailable`, nunca `invalid_reference`, pois não se prova que seja inválida.
 */
export function validateRecords(
  tables: ReadonlyMap<SheetKey, ValidationTable>,
  unavailable: ReadonlySet<SheetKey>,
  report: Report,
): void {
  let changed = true;
  const exclude = (
    t: ValidationTable,
    i: number,
    field: string,
    category: string,
  ) => {
    if (!t.alive[i]) return;
    t.alive[i] = false;
    const id = t.records[i].id as string;
    t.ids.delete(id);
    t.deadIds.add(id);
    changed = true;
    report(t.key, i, field, category);
  };
  const table = (key: SheetKey) => tables.get(key)!;
  const missing = (to: SheetKey, value: unknown) =>
    unavailable.has(to) ||
    (typeof value === "string" &&
      (table(to).deadIds.has(value) || table(to).unknownDead > 0))
      ? "dependency_unavailable"
      : "invalid_reference";
  const check = (
    from: ValidationTable,
    i: number,
    field: string,
    to: SheetKey,
    value: unknown,
    required: boolean,
  ) => {
    if (isEmpty(value)) {
      if (required) exclude(from, i, field, "invalid_reference");
    } else if (unavailable.has(to)) {
      exclude(from, i, field, "dependency_unavailable");
    } else if (typeof value !== "string" || !table(to).ids.has(value)) {
      exclude(from, i, field, missing(to, value));
    }
  };
  const each = (key: SheetKey, fn: (t: ValidationTable, i: number) => void) => {
    if (unavailable.has(key)) return;
    const t = table(key);
    t.records.forEach((_, i) => t.alive[i] && fn(t, i));
  };
  const get = (key: SheetKey, id: unknown) => {
    const t = table(key);
    const i = typeof id === "string" ? t.index.get(id) : undefined;
    return i !== undefined && t.alive[i] ? t.records[i] : undefined;
  };

  while (changed) {
    changed = false;
    for (const link of referenceLinks)
      each(link.from, (t, i) =>
        check(
          t,
          i,
          link.field,
          link.to,
          link.raw ? t.recordRows[i][link.column] : t.records[i][link.field],
          link.required,
        ),
      );
    each("agreements", (t, i) => {
      const target = agreementObligationTarget(
        t.records[i].scope as string | null,
      );
      if (!target) exclude(t, i, "scope", "invalid_value");
      else check(t, i, "obligationId", target, t.records[i].obligationId, true);
    });
    for (const { entity, spec } of vocabularyFields)
      each(entity as SheetKey, (t, i) => {
        if (!isVocabularyValueValid(spec, t.records[i][spec.property]))
          exclude(t, i, spec.property, "invalid_value");
      });
    each("participants", (t, i) => {
      if (participantBalanceMismatch(t.records[i] as never))
        exclude(t, i, "balanceCents", "balance_mismatch");
    });
    each("receipts", (t, i) => {
      const installment = get("installments", t.records[i].installmentId);
      if (installment && installment.debtId !== t.records[i].debtId)
        exclude(t, i, "installmentId", "relationship_mismatch");
    });
    each("splits", (t, i) => {
      const expense = get("expenses", t.records[i].expenseId);
      if (expense && expense.eventId !== t.records[i].eventId)
        exclude(t, i, "eventId", "relationship_mismatch");
    });
    if (!unavailable.has("splits") && !unavailable.has("expenses"))
      each("expenses", (expenses, e) => {
        const splits = table("splits");
        const shares = splits.records.filter(
          (s, i) => splits.alive[i] && s.expenseId === expenses.records[e].id,
        );
        if (!splitTotalMismatch(expenses.records[e] as never, shares as never))
          return;
        exclude(expenses, e, "amountCents", "total_mismatch");
        splits.records.forEach((s, i) => {
          if (splits.alive[i] && s.expenseId === expenses.records[e].id)
            exclude(splits, i, "shareCents", "total_mismatch");
        });
      });
  }
}
