import {
  debt,
  inst,
  payable,
  person,
  receipt,
} from "../../../shared/session/demo-builders";
import { demoSnapshot } from "../../../shared/session/demo-snapshot";
import type { SnapshotView } from "../../../shared/lib/snapshot-view";

export const TODAY = "2026-12-08";

/**
 * Synthetic snapshot for the shareable copies: a person who is creditor and debtor at once (pa),
 * a homonym with another ID (pb), and a person with equal positions both ways (pz).
 */
export function shareSnapshot(over: Partial<SnapshotView> = {}): SnapshotView {
  const base: SnapshotView = {
    ...structuredClone(demoSnapshot),
    availability: undefined,
    people: [
      person("pa", "Ana Exemplo"),
      person("pb", "Ana Exemplo"),
      person("pz", "Zeca Equilíbrio"),
    ],
    debtGroups: [],
    agreements: [],
    history: [],
    events: [],
    participants: [],
    expenses: [],
    splits: [],
    settlements: [],
    debts: [
      debt({
        id: "da",
        personId: "pa",
        description: "Empréstimo A",
        originalCents: 100_000,
        adjustmentCents: 0,
        receivedCents: 40_000,
        balanceCents: 60_000,
        scheduledCents: 60_000,
      }),
      debt({
        id: "dq",
        personId: "pa",
        description: "Compra quitada",
        originalCents: 20_000,
        receivedCents: 20_000,
        balanceCents: 0,
      }),
      debt({
        id: "dz",
        personId: "pz",
        description: "Empréstimo Z",
        originalCents: 30_000,
        receivedCents: 0,
        balanceCents: 30_000,
        scheduledCents: 30_000,
      }),
    ],
    installments: [
      inst({
        id: "i1",
        debtId: "da",
        personId: "pa",
        number: 1,
        dueDate: "2026-12-15",
        expectedCents: 50_000,
        receivedCents: 40_000,
        balanceCents: 10_000,
      }),
      inst({
        id: "i2",
        debtId: "da",
        personId: "pa",
        number: 2,
        dueDate: "2027-01-15",
        expectedCents: 50_000,
        receivedCents: 0,
        balanceCents: 50_000,
      }),
      inst({
        id: "iz",
        debtId: "dz",
        personId: "pz",
        number: 1,
        dueDate: "2026-12-20",
        expectedCents: 30_000,
        receivedCents: 0,
        balanceCents: 30_000,
      }),
    ],
    receipts: [
      receipt({
        id: "ra",
        debtId: "da",
        personId: "pa",
        amountCents: 40_000,
        date: "2026-10-05",
        referenceMonth: "2026-09",
      }),
      receipt({
        id: "rq",
        debtId: "dq",
        personId: "pa",
        amountCents: 20_000,
        date: null,
        referenceMonth: "2026-06",
      }),
    ],
    payables: [
      payable({
        id: "pya",
        creditorId: "pa",
        description: "Conta com Ana",
        dueDate: "2026-12-10",
        originalCents: 25_000,
        paidCents: 0,
        balanceCents: 25_000,
      }),
      payable({
        id: "pyb",
        creditorId: "pb",
        description: "Conta da homônima",
        dueDate: "2026-12-10",
        originalCents: 99_900,
        paidCents: 0,
        balanceCents: 99_900,
      }),
      payable({
        id: "pyz",
        creditorId: "pz",
        description: "Conta com Zeca",
        dueDate: "2026-12-12",
        originalCents: 30_000,
        paidCents: 0,
        balanceCents: 30_000,
      }),
    ],
    payments: [],
  };
  return { ...base, ...over };
}
