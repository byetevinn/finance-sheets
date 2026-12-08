import { debt, inst } from "../../../shared/session/demo-builders";
import { demoSnapshot } from "../../../shared/session/demo-snapshot";
import type {
  DebtView,
  InstallmentView,
  SnapshotView,
} from "../../../shared/lib/snapshot-view";

export const TODAY = "2026-12-08";

/** Fully synthetic snapshot: two people, never mixed. */
export function snap(
  debts: DebtView[],
  installments: InstallmentView[],
): SnapshotView {
  return {
    ...demoSnapshot,
    people: [
      { id: "pa", name: "Pessoa Exemplo", nickname: null, notes: null },
      { id: "pb", name: "Outra Pessoa", nickname: null, notes: null },
    ],
    debts,
    debtGroups: [],
    installments,
    agreements: [],
    receipts: [],
    history: [],
  };
}

export const d = (
  id: string,
  description: string | null,
  balanceCents: number | null,
  over: Partial<DebtView> = {},
  personId = "pa",
) =>
  debt({
    id,
    personId,
    description,
    balanceCents,
    originalCents: balanceCents,
    undatedCents: 0,
    overdueCents: 0,
    scheduledCents: 0,
    ...over,
  });

export const p = (
  id: string,
  debtId: string,
  number: number,
  dueDate: string | null,
  balanceCents: number | null,
  over: Partial<InstallmentView> = {},
  personId = "pa",
) =>
  inst({
    id,
    debtId,
    personId,
    number,
    dueDate,
    expectedCents: balanceCents,
    balanceCents,
    ...over,
  });
