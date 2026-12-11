import type { SheetKey } from "../../domain/availability";
import type { FieldSpec } from "./contract";

/**
 * Campos puramente descritivos (#165): um valor inválido neles é isolado (campo vira
 * desconhecido) sem excluir o registro, pois não entram em ID, vínculo, valor financeiro,
 * data, vocabulário nem regra. Lista fechada: qualquer outro campo inválido exclui o registro.
 * Conferida contra o contrato em `data/tests/record-isolation.test.ts`.
 */
export const descriptiveFields: Record<SheetKey, readonly string[]> = {
  people: ["name", "nickname", "notes"],
  debts: ["description", "category"],
  debtGroups: ["name"],
  agreements: ["notes"],
  installments: [],
  receipts: [],
  payables: ["description"],
  payments: [],
  events: ["name", "origin", "destination", "itinerary", "notes"],
  participants: ["name"],
  expenses: ["description", "category"],
  splits: [],
  settlements: [],
  history: ["before", "after", "notes"],
};

export function isDescriptive(key: SheetKey, spec: FieldSpec): boolean {
  return (
    spec.type === "text" &&
    !spec.ref &&
    !spec.vocabulary &&
    descriptiveFields[key].includes(spec.property)
  );
}
