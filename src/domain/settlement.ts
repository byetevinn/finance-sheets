export interface ParticipantBalance {
  id: string;
  balanceCents: number;
}
export interface SuggestedSettlement {
  debtorId: string;
  creditorId: string;
  amountCents: number;
}

/** Suggestions are provisional and do not change any obligation. */
export function suggestSettlements(
  balances: readonly ParticipantBalance[],
): SuggestedSettlement[] {
  const ids = new Set<string>();
  for (const item of balances) {
    if (
      !item.id ||
      ids.has(item.id) ||
      !Number.isSafeInteger(item.balanceCents)
    )
      throw new Error("Invalid participant balance");
    ids.add(item.id);
  }
  const debtors = balances
    .filter((item) => item.balanceCents < 0)
    .map((item) => ({ ...item }))
    .sort((a, b) => a.id.localeCompare(b.id, "en"));
  const creditors = balances
    .filter((item) => item.balanceCents > 0)
    .map((item) => ({ ...item }))
    .sort((a, b) => a.id.localeCompare(b.id, "en"));
  const total = balances.reduce((sum, item) => sum + item.balanceCents, 0);
  if (!Number.isSafeInteger(total) || total !== 0)
    throw new Error("Participant balances do not reconcile");
  const result: SuggestedSettlement[] = [];
  let i = 0;
  let j = 0;
  while (i < debtors.length && j < creditors.length) {
    const amountCents = Math.min(
      -debtors[i].balanceCents,
      creditors[j].balanceCents,
    );
    result.push({
      debtorId: debtors[i].id,
      creditorId: creditors[j].id,
      amountCents,
    });
    debtors[i].balanceCents += amountCents;
    creditors[j].balanceCents -= amountCents;
    if (debtors[i].balanceCents === 0) i++;
    if (creditors[j].balanceCents === 0) j++;
  }
  return result;
}
