import type { LabModel } from "./lab-model";

/** Oráculo independente (#163): totais esperados em centavos calculados só do modelo-fonte. */
export type LabOracle = {
  perPerson: Record<
    string,
    { originalCents: number; receivedCents: number; balanceCents: number }
  >;
  payables: { originalCents: number; paidCents: number; balanceCents: number };
  events: Record<
    string,
    {
      totalCents: number;
      shareByPerson: Record<string, number>;
      balanceByPerson: Record<string, number>;
    }
  >;
};

export function oracleOf(model: LabModel): LabOracle {
  const perPerson: LabOracle["perPerson"] = {};
  for (const debt of model.debts) {
    const entry = (perPerson[debt.personId] ??= {
      originalCents: 0,
      receivedCents: 0,
      balanceCents: 0,
    });
    const received = debt.receipts.reduce((sum, item) => sum + item.cents, 0);
    entry.originalCents += debt.originalCents;
    entry.receivedCents += received;
    entry.balanceCents += debt.originalCents - received;
  }
  let originalCents = 0;
  let paidCents = 0;
  for (const payable of model.payables) {
    originalCents += payable.originalCents;
    paidCents += payable.payments.reduce((sum, item) => sum + item.cents, 0);
  }
  const events: LabOracle["events"] = {};
  for (const event of model.events) {
    const shareByPerson: Record<string, number> = Object.fromEntries(
      event.participantIds.map((id) => [id, 0]),
    );
    const balanceByPerson: Record<string, number> = { ...shareByPerson };
    for (const expense of event.expenses) {
      event.participantIds.forEach((_, index) => {
        const count = event.participantIds.length;
        const share =
          Math.floor(expense.cents / count) +
          (index < expense.cents % count ? 1 : 0);
        shareByPerson[event.participantIds[index]] += share;
        balanceByPerson[event.participantIds[index]] -= share;
      });
      balanceByPerson[expense.payerId] += expense.cents;
    }
    events[event.id] = {
      totalCents: event.expenses.reduce((sum, item) => sum + item.cents, 0),
      shareByPerson,
      balanceByPerson,
    };
  }
  return {
    perPerson,
    payables: {
      originalCents,
      paidCents,
      balanceCents: originalCents - paidCents,
    },
    events,
  };
}
