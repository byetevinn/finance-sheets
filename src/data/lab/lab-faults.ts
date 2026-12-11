import type { SheetKey } from "../../domain/availability";
import { contractFor } from "../sheets/contract";
import { generateLab, type LabCase } from "./lab-seeds";

/**
 * Cenário "inconsistente" (#163): um erro intencional por vez sobre o cenário completo, cada um
 * com a aba e a categoria de diagnóstico esperadas. Nunca corrige produção; só alimenta testes.
 */
export type LabFault = {
  id: string;
  entity: SheetKey;
  category: string;
  apply: (tables: LabCase["tables"]) => void;
};

function cell(
  tables: LabCase["tables"],
  key: SheetKey,
  property: string,
  value: unknown,
  rowIndex = 1,
) {
  const contract = contractFor(key);
  const spec = contract.fields.find((item) => item.property === property)!;
  tables[contract.name][rowIndex][spec.column] = value;
}

export const labFaults: readonly LabFault[] = [
  {
    id: "dangling_receipt_debt",
    entity: "receipts",
    category: "invalid_reference",
    apply: (t) => cell(t, "receipts", "debtId", "DIV-INEXISTENTE"),
  },
  {
    id: "dangling_group",
    entity: "debts",
    category: "invalid_reference",
    apply: (t) => cell(t, "debts", "groupId", "GRP-INEXISTENTE"),
  },
  {
    id: "unknown_month_basis",
    entity: "receipts",
    category: "invalid_value",
    apply: (t) => cell(t, "receipts", "monthBasis", "Competência da conta"),
  },
  {
    id: "unknown_agreement_scope",
    entity: "agreements",
    category: "invalid_value",
    apply: (t) => cell(t, "agreements", "scope", "Pessoa"),
  },
  {
    id: "duplicate_person_id",
    entity: "people",
    category: "duplicate_id",
    apply: (t) => cell(t, "people", "id", "PES-001", 2),
  },
  {
    id: "ambiguous_date",
    entity: "debts",
    category: "invalid_row",
    apply: (t) => cell(t, "debts", "originDate", "01/02/2026"),
  },
  {
    id: "fractional_cents",
    entity: "debts",
    category: "invalid_row",
    apply: (t) => cell(t, "debts", "originalCents", 10.005),
  },
  {
    id: "formula_error",
    entity: "debts",
    category: "formula_error",
    apply: (t) => cell(t, "debts", "originalCents", "#REF!"),
  },
  {
    id: "participant_balance",
    entity: "participants",
    category: "balance_mismatch",
    apply: (t) => cell(t, "participants", "balanceCents", 999999),
  },
  {
    id: "split_total",
    entity: "splits",
    category: "total_mismatch",
    apply: (t) => cell(t, "splits", "shareCents", 0.01),
  },
];

export function generateInconsistent(faultId: string, seed = 1) {
  const fault = labFaults.find((item) => item.id === faultId);
  if (!fault) throw new Error("unknown_fault");
  const base = generateLab("complete", { seed });
  const tables = structuredClone(base.tables);
  fault.apply(tables);
  return { ...base, tables, fault };
}
